/** The five Phase 2 test programs (3 correct + 2 with syntax errors). Same text as tests/parser/*.sift */
export const PARSE_EXAMPLES = [
  { name: '✓ T1 Grades', code: `# Who passed, and how hard did they study?
analysis Grades
  load students from "students.csv" with (name text, score number, hours number)
  let total = count(students)
  keep students where score >= 60
  let passed = count(students)
  let avg = mean(students.score)
  show "Passed: " + passed + " of " + total
  show "Average score of passing students: " + avg
  if avg > 80 then
    show "Great class!"
  otherwise
    show "Room to improve."
  done
  sort students by score desc
  show students
  plot bar students score by name
end` },
  { name: '✓ T2 Maths', code: `# precedence, brackets and aggregates
analysis Maths
  load sales from "sales.csv" with (city text, amount number)
  let a = 10 + 2.5 * (3 - 1)
  let b = a / 4 - 1
  let best = max(sales.amount)
  show "Best sale: " + best
  if b < a then
    show "b is smaller"
  done
end` },
  { name: '✓ T3 Nested', code: `# upper-case keywords, nested if, assignment, line chart
ANALYSIS Trend
  LOAD sales FROM "sales.csv" WITH (city text, amount number)
  LET total = sum(sales.amount)
  total = total + 1
  IF total > 0 THEN
    IF total > 1000 THEN
      SHOW "big"
    OTHERWISE
      SHOW "small"
    DONE
  DONE
  SORT sales BY amount ASC
  PLOT line sales amount BY city
END` },
  { name: '✗ T4 no where', code: `analysis Oops
  load sales from "sales.csv" with (city text, amount number)
  keep sales price > 100
  show sales
end` },
  { name: '✗ T5 no then', code: `analysis Oops
  let avg = 70
  if avg > 80
    show "Great class!"
  done
end` },
];
