"""
Regression tests for bugs found in static/server.py during the frontend upgrade.

Each test names the bug it guards. None of them call watsonx: agent creation is
stubbed so the suite runs offline and fast.
"""

import io
import sys
import zipfile
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

import static.server as server  # noqa: E402


class _StubContext:
    def get_grounding_constraints(self):
        return {"tech_stack": "Node.js", "database": "MongoDB", "file_count": 3, "api_endpoints": 2}


@pytest.fixture
def client(tmp_path, monkeypatch):
    upload_dir = tmp_path / "uploaded_repos"
    upload_dir.mkdir()
    monkeypatch.setattr(server, "UPLOAD_DIR", upload_dir)
    monkeypatch.setattr(server, "get_agents", lambda repo_path=None: {"context": _StubContext()})
    return TestClient(server.app)


def _zip(files: dict) -> bytes:
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as zf:
        for name, data in files.items():
            zf.writestr(name, data)
    return buf.getvalue()


def _upload(client, files: dict, name="repo.zip"):
    return client.post("/api/v1/upload-repo", files={"file": (name, _zip(files), "application/zip")})


# ── Bug 1: DELETE /repos/{id} followed ".." out of the upload folder ──────────

@pytest.mark.parametrize("repo_id", ["..", "%2E%2E", "repo_1234abcd/../..", "not-a-repo"])
def test_delete_rejects_ids_outside_upload_dir(client, repo_id, tmp_path):
    canary = tmp_path / "canary.txt"
    canary.write_text("must survive")
    res = client.delete(f"/api/v1/repos/{repo_id}")
    assert 400 <= res.status_code < 500  # refused, whichever layer refuses it
    assert canary.exists(), "delete escaped the upload directory"
    assert server.UPLOAD_DIR.exists()


def test_delete_removes_an_uploaded_repo(client):
    repo = _upload(client, {"app/index.js": "x"}).json()
    res = client.delete(f"/api/v1/repos/{repo['id']}")
    assert res.status_code == 200
    assert not Path(repo["path"]).exists()


# ── Bug 2: health and generate accepted any server path as repo_path ─────────

@pytest.mark.parametrize("path", ["/", "C:\\Windows", str(ROOT / "agents")])
def test_health_rejects_unknown_repo_paths(client, path):
    res = client.get("/api/v1/health", params={"repo_path": path})
    assert res.status_code == 400


def test_generate_rejects_unknown_repo_paths(client):
    res = client.post("/api/v1/generate", json={"intent": "add social login", "repo_path": "/etc"})
    assert res.status_code == 400


def test_health_accepts_a_listed_repo(client):
    repo = client.get("/api/v1/repos").json()[0]
    res = client.get("/api/v1/health", params={"repo_path": repo["path"]})
    assert res.status_code == 200
    assert res.json()["tech_stack"] == "Node.js"


# ── Bug 3: uploaded repos never appeared in GET /repos ────────────────────────

def test_uploaded_repo_is_listed(client):
    repo = _upload(client, {"package.json": '{"name": "shop"}', "index.js": "x"}).json()
    listed = [r["path"] for r in client.get("/api/v1/repos").json()]
    assert repo["path"] in listed


# ── Bug 4: flattening a single-folder zip deleted top-level files ─────────────

def test_upload_keeps_top_level_files_next_to_one_folder(client):
    repo = _upload(client, {"README.md": "# Shop", "src/index.js": "x"}).json()
    root = Path(repo["path"])
    assert (root / "README.md").exists()
    assert (root / "src" / "index.js").exists()


def test_upload_flattens_a_single_wrapping_folder(client):
    repo = _upload(client, {"shop-main/package.json": '{"name": "shop"}', "shop-main/index.js": "x"}).json()
    root = Path(repo["path"])
    assert (root / "index.js").exists()
    assert repo["name"] == "shop"


# ── Bug 5: zip safety check was both too loose and too strict ─────────────────

@pytest.mark.parametrize("evil", ["../evil.js", "/abs.js", "C:/win.js", "a/../../evil.js", "..\\evil.js"])
def test_upload_rejects_escaping_members(client, evil):
    res = _upload(client, {evil: "x"})
    assert res.status_code == 400


def test_upload_allows_double_dots_inside_names(client):
    res = _upload(client, {"src/app..config.js": "x"})
    assert res.status_code == 200


def test_upload_rejects_non_zip(client):
    res = client.post("/api/v1/upload-repo", files={"file": ("a.txt", b"hi", "text/plain")})
    assert res.status_code == 400


# ── Bug 6: export read logs/ even on Vercel, where logs live in /tmp ──────────

def test_export_reads_the_same_log_dir_as_the_bob_client(client, tmp_path, monkeypatch):
    log_dir = tmp_path / "logs"
    log_dir.mkdir()
    (log_dir / "session_1.jsonl").write_text('{"event": "scan", "timestamp": "2026-01-01"}\n')
    monkeypatch.setattr(server, "audit_log_dir", lambda: log_dir)
    res = client.get("/api/v1/export")
    assert res.status_code == 200
    assert res.json()["total_entries"] == 1
    latest = client.get("/api/v1/logs/latest").json()
    assert latest["total"] == 1


# ── parse_spec_response edge cases ────────────────────────────────────────────

def test_parse_prefers_not_feasible_over_its_substring():
    parsed = server.parse_spec_response("Verdict: NOT_FEASIBLE because the stack has no queue")
    assert parsed["verdict"] == "NOT_FEASIBLE"


def test_parse_reads_complexity_without_backticks():
    parsed = server.parse_spec_response("**Complexity:** 8/13")
    assert parsed["complexity"] == "8/13"


def test_indexer_skips_bundled_packages_and_nested_repos(tmp_path):
    """On Vercel, 'ArcSync (Self)' sits next to _vendor/ (installed packages);
    those and the nested sample repos must not count as the project's code."""
    from integrations.ibm_bob_client import IBMBobClient

    (tmp_path / "app.py").write_text("print('mine')\n")
    for d in ("_vendor/fastapi", "site-packages/x", "sample_repos/shop", "uploaded_repos/repo_1"):
        (tmp_path / d).mkdir(parents=True)
        (tmp_path / d / "lib.py").write_text("x = 1\n")

    client = IBMBobClient.__new__(IBMBobClient)
    client.repo_path = tmp_path
    assert client._get_code_files() == ["app.py"]


def _bob_client(path):
    from integrations.ibm_bob_client import IBMBobClient
    client = IBMBobClient.__new__(IBMBobClient)
    client.repo_path = path
    return client


def test_database_comes_from_dependencies_not_stray_words(tmp_path):
    """'mongo' in a string and 'pg' inside other words used to count as a database."""
    (tmp_path / "requirements.txt").write_text("fastapi>=0.1\nrequests\n")
    (tmp_path / "app.py").write_text(
        'DESCRIPTION = "Talks to a MongoDB e-commerce API"\nupgrade = "pgdn"\n'
    )
    assert _bob_client(tmp_path)._detect_database() == "No database detected"

    (tmp_path / "requirements.txt").write_text("fastapi\nSQLAlchemy>=2.0\n")
    assert _bob_client(tmp_path)._detect_database() == "SQL (SQLAlchemy)"


def test_database_detected_from_imports(tmp_path):
    (tmp_path / "db.js").write_text("const mongoose = require('mongoose');\n")
    assert _bob_client(tmp_path)._detect_database() == "MongoDB (Mongoose ODM)"


def test_endpoints_found_in_any_file_once_each_and_not_in_tests_or_comments(tmp_path):
    (tmp_path / "server.py").write_text(
        "# Example: @app.get('/not-a-route')\n"
        "@app.get('/api/items')\nasync def items(): ...\n"
        "@app.post('/api/items')\nasync def add(): ...\n"
    )
    (tmp_path / "tests").mkdir()
    (tmp_path / "tests" / "test_server.py").write_text("@app.get('/fake')\n")
    eps = _bob_client(tmp_path)._detect_api_patterns()
    assert sorted((e["method"], e["path"]) for e in eps) == [
        ("GET", "/api/items"), ("POST", "/api/items"),
    ]
