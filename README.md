# ClawFi — Agent Safe Checkout for Steam

Automated Steam game purchasing powered by Sui blockchain payments with on-chain policy enforcement and proof anchoring.

## Architecture

- **On-chain Policy**: Sui Move contract enforces per-tx limits, daily limits, and whitelist
- **Atomic Payment**: Policy check + SUI transfer in a single PTB (all-or-nothing)
- **Proof Anchoring**: Every purchase produces a proof bundle (screenshots + hashes) anchored on-chain and uploaded to Walrus

## Pipeline (9 Steps)

1. **Policy Check** — Read on-chain Policy object, verify limits
2. **Vendor Quote** — Get SUI/USD exchange rate
3. **Vendor Purchase** — Atomic PTB: policy assert + payment → receive Steam wallet code
4. **Steam Login** — Playwright: cookie injection or username/password + TOTP
5. **Steam Redeem** — Navigate to redeem page, enter wallet code
6. **Steam Purchase** — Search game → add to cart → purchase with wallet balance
7. **Proof Assemble** — Collect artifacts, compute bundle hash
8. **Proof Anchor** — `record_proof` moveCall writes hash on-chain
9. **Walrus Upload** — Upload full proof bundle JSON

## Quick Start

```bash
# Install dependencies
pnpm install

# Copy and fill environment variables
cp .env.example .env

# Type check
pnpm typecheck

# Run
pnpm demo:steam buy --game "Portal 2" --amount 9.99
```

## Project Structure

```
ClawFi/
├── apps/runner/          # CLI entry point + orchestrator
├── packages/
│   ├── types/            # Shared TypeScript types
│   ├── secrets/          # AES-256-GCM encryption
│   ├── sui/              # Sui SDK wrapper (client, wallet, PTB, anchor)
│   ├── policy/           # On-chain policy reader + checker
│   ├── vendor/           # Gift card vendor abstraction
│   ├── automation/       # Playwright Steam automation
│   └── proof/            # Proof bundle assembly + Walrus upload
└── move/clawfi_policy/   # Sui Move smart contract
```

## Security

- **Secrets**: AES-256-GCM with PBKDF2 (100K iterations) key derivation
- **No mock payments**: All payment logic goes through real on-chain PTBs
- **Partial proofs**: If any step fails, a partial proof bundle is saved locally
- **Policy enforcement**: On-chain Move contract is the source of truth for limits

## Development

```bash
# Type check all packages
pnpm typecheck

# Deploy Move contract (requires Sui CLI)
cd move/clawfi_policy && sui client publish --gas-budget 100000000
```
