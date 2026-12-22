# Security Policy

This is a Master's thesis project. It has not been audited by a third party and
is not meant for production use or real funds.

To report a vulnerability, use **Security > Report a vulnerability** on GitHub
instead of opening a public issue.

Known limitations, the static analysis results and the design trade-offs are in
[docs/security.md](docs/security.md).

The private keys in `seed.sh`, `setup.sh`, `mcp/src/tools/anvil.ts` and
`docs/test-accounts.md` are Anvil's public default accounts. They are for local
testing only.
