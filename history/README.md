# Earlier versions

- `flickerloop/`: the first version, live on testnet with two seeded loops and the "Last Call" jam.
- `flickerloop2/`: the same realm with six more seeded tavern loops. It was deployed to testnet but never enabled, because its `init()` normalized every seed frame and the enable step cost more gas than the testnet approver pays (see the note in the top-level README).

The current realm is `../realm/` (deployed as `flickerloop3`): the same eight loops as `flickerloop2`, with seed frames pre-padded so `init()` stays cheap.
