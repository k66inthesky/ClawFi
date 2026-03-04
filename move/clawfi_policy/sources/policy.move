module clawfi_policy::policy {
    use sui::object::{Self, UID};
    use sui::tx_context::{Self, TxContext};
    use sui::transfer;
    use sui::event;

    // ── Errors ──
    const EPolicyPaused: u64 = 0;
    const ENotWhitelisted: u64 = 1;
    const EExceedsMaxPerTx: u64 = 2;
    const EExceedsDailyLimit: u64 = 3;
    const ENotAdmin: u64 = 4;

    // ── Events ──
    public struct PaymentAllowed has copy, drop {
        sender: address,
        amount: u64,
    }

    public struct ProofRecorded has copy, drop {
        anchor_id: address,
        bundle_hash: vector<u8>,
        recorder: address,
    }

    // ── Objects ──
    public struct Policy has key, store {
        id: UID,
        admin: address,
        max_amount_per_tx: u64,
        daily_limit: u64,
        daily_spent: u64,
        whitelist: vector<address>,
        paused: bool,
    }

    public struct ProofAnchor has key, store {
        id: UID,
        bundle_hash: vector<u8>,
        recorder: address,
        timestamp_ms: u64,
    }

    // ── Init ──
    fun init(ctx: &mut TxContext) {
        let policy = Policy {
            id: object::new(ctx),
            admin: tx_context::sender(ctx),
            max_amount_per_tx: 1_000_000_000_000, // 1000 SUI
            daily_limit: 5_000_000_000_000,        // 5000 SUI
            daily_spent: 0,
            whitelist: vector::empty(),
            paused: false,
        };
        transfer::share_object(policy);
    }

    // ── Policy check (called in PTB before payment) ──
    public fun assert_payment_allowed(
        policy: &mut Policy,
        amount: u64,
        sender: address,
    ) {
        assert!(!policy.paused, EPolicyPaused);

        if (!vector::is_empty(&policy.whitelist)) {
            assert!(vector::contains(&policy.whitelist, &sender), ENotWhitelisted);
        };

        assert!(amount <= policy.max_amount_per_tx, EExceedsMaxPerTx);
        assert!(policy.daily_spent + amount <= policy.daily_limit, EExceedsDailyLimit);

        policy.daily_spent = policy.daily_spent + amount;

        event::emit(PaymentAllowed { sender, amount });
    }

    // ── Proof anchor ──
    public fun record_proof(
        _anchor_store: &mut UID,
        bundle_hash: vector<u8>,
        ctx: &mut TxContext,
    ) {
        let recorder = tx_context::sender(ctx);
        let anchor = ProofAnchor {
            id: object::new(ctx),
            bundle_hash: bundle_hash,
            recorder,
            timestamp_ms: 0, // epoch_timestamp_ms not available in all versions
        };

        event::emit(ProofRecorded {
            anchor_id: object::uid_to_address(&anchor.id),
            bundle_hash: anchor.bundle_hash,
            recorder,
        });

        transfer::share_object(anchor);
    }

    // ── Admin functions ──
    public fun set_paused(policy: &mut Policy, paused: bool, ctx: &TxContext) {
        assert!(tx_context::sender(ctx) == policy.admin, ENotAdmin);
        policy.paused = paused;
    }

    public fun set_max_per_tx(policy: &mut Policy, max: u64, ctx: &TxContext) {
        assert!(tx_context::sender(ctx) == policy.admin, ENotAdmin);
        policy.max_amount_per_tx = max;
    }

    public fun set_daily_limit(policy: &mut Policy, limit: u64, ctx: &TxContext) {
        assert!(tx_context::sender(ctx) == policy.admin, ENotAdmin);
        policy.daily_limit = limit;
    }

    public fun add_to_whitelist(policy: &mut Policy, addr: address, ctx: &TxContext) {
        assert!(tx_context::sender(ctx) == policy.admin, ENotAdmin);
        if (!vector::contains(&policy.whitelist, &addr)) {
            vector::push_back(&mut policy.whitelist, addr);
        };
    }

    public fun reset_daily_spent(policy: &mut Policy, ctx: &TxContext) {
        assert!(tx_context::sender(ctx) == policy.admin, ENotAdmin);
        policy.daily_spent = 0;
    }
}
