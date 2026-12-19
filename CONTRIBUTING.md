# Contributing to Orbit

Thank you for contributing to Orbit (by Papiniz).

## Guidelines

1. Keep changes modular and strictly scoped to the issue or feature.
2. Never add fabricated skill content, fake agent compatibility claims, or placeholder handlers.
3. All agent mutations must create a backup, write atomically, validate the result, and support rollback.
4. Never execute scripts fetched from external GitHub repositories automatically.
5. Run the automated test suite before opening a pull request:

```bash
npm test
```

6. For desktop WebView changes, rebuild and verify `Orbit.exe` remains under 20 MB:

```powershell
cd packaging\go
go build -trimpath -ldflags="-H=windowsgui -s -w" -o ..\..\Orbit.exe .
```

## License

By submitting a contribution, you agree that your contribution will be licensed under the MIT License in `LICENSE`.
