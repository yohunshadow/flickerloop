# Jam: Last Call

> A mug slides down the bar, left to right\. Draw it where it is in your slot\.

2 of 6 slots drawn, 24x4 characters each. The film stays folded until the last slot is filled; you only see the bottom edge of each drawn frame.

```text
        +------------------------+
slot  1 |========================|  g1r06mv2...x5c6
slot  2 |========================|  g13589n9...rphj
slot  3 |........................|  open
slot  4 |........................|  open
slot  5 |........................|  open
slot  6 |........................|  open
        +------------------------+
```

## Draw a slot

One slot per address. Rows split by \n, printable ASCII, no backticks.

```text
gnokey maketx call -pkgpath gno.land/r/g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5/flickerloop -func DrawSlot -args 3 -args <slot-number-minus-1> -args '<frame>' ...
```

[Back to the wall](/r/g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5/flickerloop)
