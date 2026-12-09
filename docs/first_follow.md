| Non-terminal | FIRST | FOLLOW |
|---|---|---|
| S' | { ANALYSIS } | { $ } |
| program | { ANALYSIS } | { $ } |
| stmts | { ID, IF, KEEP, LET, LOAD, PLOT, SHOW, SORT, ε } | { DONE, END, ID, IF, KEEP, LET, LOAD, OTHERWISE, PLOT, SHOW, SORT } |
| stmt | { ID, IF, KEEP, LET, LOAD, PLOT, SHOW, SORT } | { DONE, END, ID, IF, KEEP, LET, LOAD, OTHERWISE, PLOT, SHOW, SORT } |
| cols | { ID } | { ), , } |
| col | { ID } | { ), , } |
| type | { NUMBER_T, TEXT_T } | { ), , } |
| order | { ASC, DESC } | { DONE, END, ID, IF, KEEP, LET, LOAD, OTHERWISE, PLOT, SHOW, SORT } |
| kind | { BAR, LINE } | { ID } |
| cond | { (, ID, NUMLIT, STRLIT } | { DONE, END, ID, IF, KEEP, LET, LOAD, OTHERWISE, PLOT, SHOW, SORT, THEN } |
| expr | { (, ID, NUMLIT, STRLIT } | { ), +, -, DONE, END, ID, IF, KEEP, LET, LOAD, OTHERWISE, PLOT, RELOP, SHOW, SORT, THEN } |
| term | { (, ID, NUMLIT, STRLIT } | { ), *, +, -, /, DONE, END, ID, IF, KEEP, LET, LOAD, OTHERWISE, PLOT, RELOP, SHOW, SORT, THEN } |
| factor | { (, ID, NUMLIT, STRLIT } | { ), *, +, -, /, DONE, END, ID, IF, KEEP, LET, LOAD, OTHERWISE, PLOT, RELOP, SHOW, SORT, THEN } |
