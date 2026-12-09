export const EXAMPLES = [
  { name: 'Grades', code: `# Who passed, and how hard did they study?
analysis Grades
  load students from "students.csv" with (name text, score number, hours number)
  let total = count(students)
  keep students where score >= 60
  let passed = count(students)
  let avg = mean(students.score)
  show "Passed: " + passed + " of " + total
  if avg > 80 then
    show "Great class!"
  otherwise
    show "Room to improve."
  done
  sort students by score desc
  show students
  plot bar students score by name
end` },
  { name: 'Quick', code: `analysis Quick
  load sales from "sales.csv" with (city text, amount number)
  keep sales where amount > 100
  sort sales by amount desc
  show sales
end` },
  { name: 'Numbers', code: `analysis Maths
  let a = 10 + 2.5 * (3 - 1)
  let b = a / 4
  show "Result: " + b
end` },
  { name: '4 Errors', code: `# All four lexical errors
analysis Oops
  load sales from "sales.csv" with (city text, amount number)
  let total_revenue_for_all_regions = 5
  let rate = 3.4.5
  let code = 12abc
  keep sales where amount >= 100 $
  show "Unfinished
end` },
];
