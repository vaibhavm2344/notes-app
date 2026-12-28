const text = (value) => ({ type: "text", text: value });
const line = (value) => ({ type: "paragraph", ...(value && { content: [text(value)] }) });
const heading = (value) => ({ type: "heading", attrs: { level: 2 }, content: [text(value)] });
const bullets = (...items) => ({
  type: "bulletList",
  content: (items.length > 0 ? items : [""]).map((item) => ({ type: "listItem", content: [line(item)] })),
});
const tasks = (count = 1) => ({
  type: "taskList",
  content: Array.from({ length: count }, () => ({ type: "taskItem", attrs: { checked: false }, content: [line("")] })),
});
const doc = (...content) => ({ type: "doc", content });
const today = () => new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" });

function thisWeek() {
  const monday = new Date();
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return monday.toLocaleDateString(undefined, { day: "numeric", month: "long" });
}

// `make` runs when a template is chosen, so dates are always current.
export const TEMPLATES = [
  {
    name: "Meeting notes",
    description: "Agenda, notes, decisions and who does what",
    make: () => ({
      title: `Meeting, ${today()}`,
      body: doc(heading("People"), bullets(), heading("Agenda"), bullets(), heading("Notes"), line(), heading("Decisions"), bullets(), heading("To do"), tasks(2)),
    }),
  },
  {
    name: "Daily journal",
    description: "What happened, what went well, and tomorrow",
    make: () => ({
      title: today(),
      body: doc(heading("Today"), line(), heading("Went well"), bullets(), heading("Could be better"), bullets(), heading("Tomorrow"), tasks(2)),
    }),
  },
  {
    name: "Study notes",
    description: "Main ideas, terms, questions and a summary",
    make: () => ({
      title: "Study notes: ",
      body: doc(heading("Main ideas"), bullets(), heading("Terms to remember"), bullets("Term: meaning"), heading("Questions"), tasks(2), heading("Summary"), line()),
    }),
  },
  {
    name: "Project plan",
    description: "Goal, steps, dates and risks",
    make: () => ({
      title: "Project: ",
      body: doc(heading("Goal"), line(), heading("Done when"), bullets(), heading("Steps"), tasks(4), heading("Dates"), bullets("Start: ", "Finish: "), heading("Risks"), bullets()),
    }),
  },
  {
    name: "Weekly plan",
    description: "Priorities and a list for each day",
    make: () => ({
      title: `Week of ${thisWeek()}`,
      body: doc(heading("Top priorities"), tasks(3), ...["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Weekend"].flatMap((day) => [heading(day), tasks()])),
    }),
  },
  {
    name: "Personal note",
    description: "A thought, why it matters, and what to do next",
    make: () => ({
      title: "",
      body: doc(heading("What is on my mind"), line(), heading("Why it matters"), line(), heading("Next step"), tasks()),
    }),
  },
];
