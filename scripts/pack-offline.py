"""Build and read back both offline bundles from one Git index snapshot."""
from pathlib import Path
from tempfile import TemporaryDirectory
import gzip
import hashlib
import io
import json
import os
import subprocess
import tarfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "release"


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT)


def require(condition, message):
    if not condition:
        raise RuntimeError(message)


def collect():
    tree = git("write-tree").decode().strip()
    pkg = json.loads(git("show", tree + ":package.json"))
    paths = ["package.json", "CHANGELOG.md", *pkg["files"]]
    archive = git("archive", "--format=tar", tree, "--", *paths)
    files = {}
    with tarfile.open(fileobj=io.BytesIO(archive)) as source:
        for entry in source:
            if entry.isdir():
                continue
            require(entry.isfile(), "Unexpected archive entry: " + entry.name)
            files[entry.name] = (source.extractfile(entry).read(), 0o755 if entry.mode & 0o111 else 0o644)
    files["INSTALL.md"] = files["docs/INSTALL-OFFLINE.md"]
    return pkg, files


def build():
    pkg, files = collect()
    name = pkg["name"]
    prefix = f"{name}-{pkg['version']}-offline"
    expected = {name + "/" + k: v for k, v in sorted(files.items())}
    OUT.mkdir(exist_ok=True)
    with TemporaryDirectory(dir=OUT) as temp:
        bundle = Path(temp) / (prefix + ".zip")
        tarball = Path(temp) / (prefix + ".tar.gz")
        with zipfile.ZipFile(bundle, "w") as z, gzip.GzipFile(str(tarball), "wb", mtime=0) as stream:
            with tarfile.open(mode="w", fileobj=stream) as t:
                for key, (data, mode) in expected.items():
                    zi = zipfile.ZipInfo(key)
                    zi.create_system = 3
                    zi.external_attr = (0o100000 | mode) << 16
                    z.writestr(zi, data, compress_type=zipfile.ZIP_DEFLATED)
                    ti = tarfile.TarInfo(key)
                    ti.mode, ti.size = mode, len(data)
                    t.addfile(ti, io.BytesIO(data))
        with zipfile.ZipFile(bundle) as z, tarfile.open(tarball) as t:
            require(z.namelist() == t.getnames() == list(expected), "File lists differ")
            for key, (data, mode) in expected.items():
                require(z.read(key) == t.extractfile(key).read() == data, "Bad content: " + key)
                require((z.getinfo(key).external_attr >> 16) & 0o777 == t.getmember(key).mode == mode,
                        "Bad permissions: " + key)
        sums = Path(temp) / "SHA256SUMS.txt"
        sums.write_text("".join(hashlib.sha256(p.read_bytes()).hexdigest() + "  " + p.name + "\n"
                                for p in (bundle, tarball)), encoding="utf-8")
        for src in (bundle, tarball, sums):
            os.replace(src, OUT / src.name)
    print(prefix, len(files), "files,", sum(len(v[0]) for v in files.values()), "bytes unpacked")


if __name__ == "__main__":
    build()
