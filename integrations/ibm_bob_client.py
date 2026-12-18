import json
import re
import datetime
import os
from pathlib import Path

# File extensions to index (code files only)
CODE_EXTENSIONS = {
    '.py', '.js', '.ts', '.jsx', '.tsx', '.java', '.go', '.rb', '.rs',
    '.cs', '.php', '.swift', '.kt', '.scala', '.sql', '.graphql',
    '.json', '.yaml', '.yml', '.toml', '.xml', '.md'
}

# Directories to skip
SKIP_DIRS = {
    'node_modules', '.git', '__pycache__', '.venv', 'venv', 'env',
    '.next', 'dist', 'build', '.cache', 'coverage', '.idea', '.vscode',
    # Installed packages: Vercel bundles them into _vendor/ next to the app
    '_vendor', 'site-packages', '.vercel',
    # Local tool caches
    '.pytest_cache', '.playwright-mcp', '.impeccable',
    # Other repositories that live inside this one; analyze them on their own
    'sample_repos', 'test_repos', 'uploaded_repos',
}

# Key file patterns for architectural analysis
KEY_PATTERNS = {
    'model': ['model', 'schema', 'entity', 'migration'],
    'route': ['route', 'controller', 'handler', 'endpoint', 'api', 'view'],
    'middleware': ['middleware', 'interceptor', 'guard', 'filter', 'hook'],
    'config': ['config', 'setting', 'env', 'constant'],
    'test': ['test', 'spec', '__test__'],
    'auth': ['auth', 'login', 'session', 'jwt', 'oauth', 'permission'],
    'database': ['db', 'database', 'connection', 'pool', 'migration'],
    'service': ['service', 'util', 'helper', 'lib']
}


class IBMBobClient:
    """
    Core integration for Arch-Sync to interface with the IBM Bob IDE context layer.
    Satisfies FR2: Repository Context Injection.
    """
    def __init__(self, repo_path="."):
        self.repo_path = Path(repo_path)
        # Use /tmp on Vercel (read-only filesystem)
        if os.environ.get("VERCEL"):
            self.audit_log_path = Path("/tmp/logs/ibm_bob_audit")
        else:
            self.audit_log_path = Path("logs/ibm_bob_audit")
        try:
            self.audit_log_path.mkdir(parents=True, exist_ok=True)
        except OSError:
            self.audit_log_path = Path("/tmp/logs/ibm_bob_audit")
            self.audit_log_path.mkdir(parents=True, exist_ok=True)
        self.session_id = f"session_{datetime.datetime.now().strftime('%Y%m%d_%H%M%S')}"

    def get_repository_context(self):
        """
        Queries the IBM Bob Layer to ingest metadata (directory structure, schema files).
        Ensures architectural alignment and zero framework hallucinations.
        """
        metadata = {
            "tech_stack": self._detect_tech_stack(),
            "database": self._detect_database(),
            "dependencies": self._extract_dependencies(),
            "directory_map": self._get_code_files(),
            "file_contents": self._read_key_files(),
            "file_tags": self._tag_files(),
            "api_patterns": self._detect_api_patterns(),
            "timestamp": str(datetime.datetime.now())
        }

        self.log_event("Repository Context Extraction", {
            "tech_stack": metadata["tech_stack"],
            "database": metadata["database"],
            "files_indexed": len(metadata["directory_map"]),
            "key_files_read": len(metadata["file_contents"]),
        })
        return metadata

    def _get_code_files(self):
        """Get all code files, excluding irrelevant directories."""
        files = []
        try:
            for p in self.repo_path.rglob('*'):
                if p.is_file() and p.suffix in CODE_EXTENSIONS:
                    # Skip files in excluded directories
                    parts = p.relative_to(self.repo_path).parts
                    if not any(skip in parts for skip in SKIP_DIRS):
                        files.append(str(p.relative_to(self.repo_path)))
        except Exception:
            pass
        return files

    def _detect_tech_stack(self):
        """Detect the tech stack from project files."""
        stack_parts = []

        # Language/Runtime detection
        if (self.repo_path / "package.json").exists():
            pkg = self._read_json(self.repo_path / "package.json")
            deps = {**pkg.get("dependencies", {}), **pkg.get("devDependencies", {})}
            if "express" in deps:
                stack_parts.append("Node.js/Express")
            elif "next" in deps:
                stack_parts.append("Next.js")
            elif "react" in deps:
                stack_parts.append("React")
            elif "vue" in deps:
                stack_parts.append("Vue.js")
            else:
                stack_parts.append("Node.js")
        elif (self.repo_path / "requirements.txt").exists():
            reqs = (self.repo_path / "requirements.txt").read_text(errors='ignore').lower()
            if "fastapi" in reqs:
                stack_parts.append("Python/FastAPI")
            elif "django" in reqs:
                stack_parts.append("Python/Django")
            elif "flask" in reqs:
                stack_parts.append("Python/Flask")
            else:
                stack_parts.append("Python")
        elif (self.repo_path / "pom.xml").exists():
            stack_parts.append("Java/Maven")
        elif (self.repo_path / "build.gradle").exists():
            stack_parts.append("Java/Gradle")
        elif (self.repo_path / "go.mod").exists():
            stack_parts.append("Go")
        elif (self.repo_path / "Cargo.toml").exists():
            stack_parts.append("Rust")
        elif (self.repo_path / "Gemfile").exists():
            stack_parts.append("Ruby")
        else:
            stack_parts.append("Unknown")

        return " + ".join(stack_parts) if stack_parts else "Unknown"

    # Database drivers, by the package name a project declares or imports.
    DATABASE_DRIVERS = [
        ("MongoDB (Mongoose ODM)", ["mongoose"]),
        ("MongoDB", ["mongodb", "pymongo", "motor", "mongoengine"]),
        ("SQL (Prisma)", ["prisma", "@prisma/client"]),
        ("SQL (SQLAlchemy)", ["sqlalchemy", "flask-sqlalchemy", "sqlmodel"]),
        ("SQL (Sequelize)", ["sequelize"]),
        ("SQL (TypeORM)", ["typeorm"]),
        ("PostgreSQL", ["pg", "postgres", "psycopg", "psycopg2", "psycopg2-binary", "asyncpg"]),
        ("MySQL", ["mysql", "mysql2", "pymysql", "mysqlclient"]),
        ("SQLite", ["sqlite3", "better-sqlite3"]),
        ("Redis", ["redis", "ioredis"]),
        ("DynamoDB", ["@aws-sdk/client-dynamodb", "dynamodb", "pynamodb"]),
    ]

    def _detect_database(self):
        """Detect the database from declared dependencies, then from imports.

        Matches whole package names only: a word such as "mongo" in a comment
        or string, or the letters "pg" inside another word, says nothing about
        the database a project uses.
        """
        declared = set()
        pkg_file = self.repo_path / "package.json"
        if pkg_file.exists():
            pkg = self._read_json(pkg_file)
            for key in ("dependencies", "devDependencies"):
                declared.update(name.lower() for name in pkg.get(key, {}) or {})
        req_file = self.repo_path / "requirements.txt"
        if req_file.exists():
            for line in req_file.read_text(errors='ignore').splitlines():
                name = re.split(r"[\s<>=!~\[;#]", line.strip(), maxsplit=1)[0].lower()
                if name:
                    declared.add(name)

        imported = set()
        import_re = re.compile(
            r"""require\(\s*['"]([@\w./-]+)['"]\s*\)"""
            r"""|^\s*import\s+(?:[\w{}*,\s]+\s+from\s+)?['"]([@\w./-]+)['"]"""
            r"""|^\s*(?:from|import)\s+([\w.]+)""",
            re.MULTILINE,
        )
        for f in self._get_code_files():
            if Path(f).suffix not in ('.py', '.js', '.ts', '.jsx', '.tsx'):
                continue
            try:
                content = (self.repo_path / f).read_text(errors='ignore')
            except Exception:
                continue
            for match in import_re.finditer(content):
                name = next(g for g in match.groups() if g)
                imported.add(name.lower())
                imported.add(name.lower().split(".")[0])

        for found in (declared, imported):
            for label, packages in self.DATABASE_DRIVERS:
                if any(p in found for p in packages):
                    return label
        return "No database detected"

    def _extract_dependencies(self):
        """Extract dependency list from manifest files."""
        deps = {}
        if (self.repo_path / "package.json").exists():
            pkg = self._read_json(self.repo_path / "package.json")
            deps = pkg.get("dependencies", {})
        elif (self.repo_path / "requirements.txt").exists():
            try:
                lines = (self.repo_path / "requirements.txt").read_text(errors='ignore').strip().split('\n')
                for line in lines:
                    line = line.strip()
                    if line and not line.startswith('#'):
                        name = line.split('>=')[0].split('==')[0].split('<=')[0].split('<')[0].split('>')[0].strip()
                        deps[name] = line
            except Exception:
                pass
        return deps

    def _read_key_files(self):
        """Read content of architecturally significant files (models, routes, configs)."""
        key_files = {}
        max_lines = 80

        for f in self._get_code_files():
            fname = f.lower()
            is_key = any(
                pattern in fname
                for patterns in KEY_PATTERNS.values()
                for pattern in patterns
            )
            if is_key:
                try:
                    content = (self.repo_path / f).read_text(errors='ignore')
                    lines = content.split('\n')[:max_lines]
                    key_files[f] = '\n'.join(lines)
                except Exception:
                    pass

        return key_files

    def _tag_files(self):
        """Tag each file with its architectural role."""
        tags = {}
        for f in self._get_code_files():
            fname = f.lower()
            file_tags = []
            for tag, patterns in KEY_PATTERNS.items():
                if any(p in fname for p in patterns):
                    file_tags.append(tag)
            tags[f] = file_tags if file_tags else ['source']
        return tags

    def _detect_api_patterns(self):
        """Detect API endpoint patterns from route files."""
        patterns = []
        for f in self._get_code_files():
            # Routes live wherever the app defines them (static/server.py here),
            # so scan every source file, not only ones named like routes.
            if Path(f).suffix in ('.py', '.js', '.ts', '.jsx', '.tsx') and not self._is_test_file(f):
                try:
                    content = (self.repo_path / f).read_text(errors='ignore')
                    # Example routes in comments are not endpoints
                    content = "\n".join(
                        line for line in content.splitlines()
                        if not line.lstrip().startswith(("#", "//", "*"))
                    )
                    # Look for Express/FastAPI route patterns
                    import re
                    # Express: router.get('/path', ...) or app.post('/path', ...)
                    express_routes = re.findall(
                        r'(?<!@)\b(?:router|app)\.(get|post|put|patch|delete)\s*\(\s*[\'"]([^\'"]+)[\'"]',
                        content, re.IGNORECASE
                    )
                    for method, path in express_routes:
                        patterns.append({"method": method.upper(), "path": path, "file": f})

                    # FastAPI: @app.get("/path") or @router.post("/path")
                    fastapi_routes = re.findall(
                        r'@(?:app|router)\.(get|post|put|patch|delete)\s*\(\s*[\'"]([^\'"]+)[\'"]',
                        content, re.IGNORECASE
                    )
                    for method, path in fastapi_routes:
                        patterns.append({"method": method.upper(), "path": path, "file": f})
                except Exception:
                    pass
        return patterns

    @staticmethod
    def _is_test_file(rel_path):
        """True for test code, whose route calls exercise endpoints rather than define them."""
        path = Path(rel_path)
        name = path.name.lower()
        return (
            any(part.lower() in ("tests", "test", "__tests__", "spec") for part in path.parts[:-1])
            or name.startswith("test_")
            or path.stem.lower().endswith(("_test", ".test", ".spec"))
        )

    def _read_json(self, path):
        """Safely read a JSON file."""
        try:
            with open(path, 'r', errors='ignore') as f:
                return json.load(f)
        except Exception:
            return {}

    def log_event(self, task_name, payload):
        """
        Records tasks and sessions for the mandatory IBM Bob Report.
        """
        log_entry = {
            "session_id": self.session_id,
            "task": task_name,
            "details": payload,
            "timestamp": str(datetime.datetime.now())
        }

        try:
            log_file = self.audit_log_path / f"{self.session_id}.jsonl"
            with open(log_file, "a") as f:
                f.write(json.dumps(log_entry) + "\n")
        except OSError:
            pass  # Gracefully handle read-only filesystem

        print(f"[IBM Bob Audit] Task recorded: {task_name}")

    def get_audit_log_path(self):
        """Returns the path to the current session's audit log."""
        return self.audit_log_path / f"{self.session_id}.jsonl"


# Usage Example for the Hackathon Submission
if __name__ == "__main__":
    client = IBMBobClient()
    context = client.get_repository_context()
    print(f"Context ingested for Arch-Sync: {context['tech_stack']}")
    print(f"Database: {context['database']}")
    print(f"Files: {len(context['directory_map'])}")
    print(f"Key files read: {len(context['file_contents'])}")
    print(f"API patterns: {len(context['api_patterns'])}")