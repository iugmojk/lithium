# Contributing to Lithium

Install Node.js 18 or later and put FFmpeg and FFprobe on your `PATH`. No npm packages are required. Run the tests from the project root.

```powershell
npm test
```

Tests for optional tools may be skipped when their dependencies are absent. For a manual check, run the [sample conversion](README.md#try-a-sample-conversion) from an isolated data folder. Start the server on a spare port to keep this session separate from an existing instance.

```powershell
$env:KGO_DATA_DIR = Join-Path ([System.IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString())
$env:PORT = '4131'
npm start
```

Open <http://localhost:4131>. Stop the server with Ctrl+C and remove the two environment variables from your shell when finished. Use silent synthetic media and disable the completion chime when testing in a shared environment.

Open a [GitHub issue](https://github.com/iugmojk/lithium/issues) with the observed behavior, encoder versions, output profile, and a synthetic reproduction if possible. Keep local configuration, logs, personal media and paths out of issues and pull requests. In a pull request, describe the change, list the tests you ran and update the [user guide](docs/usage.md) if behavior changed. See [SECURITY.md](SECURITY.md) for private vulnerability reporting.
