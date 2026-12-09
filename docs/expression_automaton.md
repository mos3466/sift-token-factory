Expression automaton: 18 LR(0) states

**I0**

- S' → • expr
- expr → • expr + term
- expr → • expr - term
- expr → • term
- term → • term * factor
- term → • term / factor
- term → • factor
- factor → • NUMLIT
- factor → • STRLIT
- factor → • ID
- factor → • ( expr )

GOTO: (→I7, ID→I6, NUMLIT→I4, STRLIT→I5, expr→I1, factor→I3, term→I2

**I1**

- S' → expr •
- expr → expr • + term
- expr → expr • - term

GOTO: +→I8, -→I9

**I2**

- expr → term •
- term → term • * factor
- term → term • / factor

GOTO: *→I10, /→I11

**I3**

- term → factor •

GOTO: —

**I4**

- factor → NUMLIT •

GOTO: —

**I5**

- factor → STRLIT •

GOTO: —

**I6**

- factor → ID •

GOTO: —

**I7**

- expr → • expr + term
- expr → • expr - term
- expr → • term
- term → • term * factor
- term → • term / factor
- term → • factor
- factor → • NUMLIT
- factor → • STRLIT
- factor → • ID
- factor → • ( expr )
- factor → ( • expr )

GOTO: (→I7, ID→I6, NUMLIT→I4, STRLIT→I5, expr→I12, factor→I3, term→I2

**I8**

- expr → expr + • term
- term → • term * factor
- term → • term / factor
- term → • factor
- factor → • NUMLIT
- factor → • STRLIT
- factor → • ID
- factor → • ( expr )

GOTO: (→I7, ID→I6, NUMLIT→I4, STRLIT→I5, factor→I3, term→I13

**I9**

- expr → expr - • term
- term → • term * factor
- term → • term / factor
- term → • factor
- factor → • NUMLIT
- factor → • STRLIT
- factor → • ID
- factor → • ( expr )

GOTO: (→I7, ID→I6, NUMLIT→I4, STRLIT→I5, factor→I3, term→I14

**I10**

- term → term * • factor
- factor → • NUMLIT
- factor → • STRLIT
- factor → • ID
- factor → • ( expr )

GOTO: (→I7, ID→I6, NUMLIT→I4, STRLIT→I5, factor→I15

**I11**

- term → term / • factor
- factor → • NUMLIT
- factor → • STRLIT
- factor → • ID
- factor → • ( expr )

GOTO: (→I7, ID→I6, NUMLIT→I4, STRLIT→I5, factor→I16

**I12**

- expr → expr • + term
- expr → expr • - term
- factor → ( expr • )

GOTO: )→I17, +→I8, -→I9

**I13**

- expr → expr + term •
- term → term • * factor
- term → term • / factor

GOTO: *→I10, /→I11

**I14**

- expr → expr - term •
- term → term • * factor
- term → term • / factor

GOTO: *→I10, /→I11

**I15**

- term → term * factor •

GOTO: —

**I16**

- term → term / factor •

GOTO: —

**I17**

- factor → ( expr ) •

GOTO: —
