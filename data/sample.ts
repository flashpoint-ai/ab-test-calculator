import type { Lever } from "../lib/plan.ts";

/** A made-up credit card offer. Swap in your own levers. */
export const sample: Lever[] = [
  { name: "Intro APR", levels: ["0%", "3%", "6%", "9%", "12%"], kind: "offer" },
  { name: "Annual fee", levels: ["$0", "$49", "$95", "$195", "$395"], kind: "offer" },
  { name: "Credit line", levels: ["$1k", "$3k", "$5k", "$10k", "$20k"], kind: "offer" },
  { name: "Late fee", levels: ["$0", "$10", "$20", "$30", "$40"], kind: "offer" },
  { name: "Support", levels: ["Chat", "Email", "Phone", "24/7 phone", "Personal rep"], kind: "offer" },
  { name: "Rewards", levels: ["None", "1% back", "2% back", "3% back", "Travel points"], kind: "offer" },
  { name: "Credit check", levels: ["None", "Soft pull", "Hard pull", "Hard pull, later", "Pre-approved"], kind: "offer" },
  { name: "Segment", levels: ["Students", "New grads", "Families", "Renters", "Homeowners", "Business owners", "Travelers", "Retirees"], kind: "audience" },
  { name: "Channel", levels: ["Search", "Social", "Email", "Direct mail", "In branch"], kind: "audience" },
];

export const landingPage: Lever[] = [
  { name: "Headline", levels: ["Save time", "Save money", "Feel confident"], kind: "offer" },
  { name: "Hero image", levels: ["Product", "Customer", "Results"], kind: "offer" },
  { name: "Price shown", levels: ["Monthly", "Yearly", "Hidden"], kind: "offer" },
  { name: "Button", levels: ["Start free", "Book a demo"], kind: "offer" },
  { name: "Visitor", levels: ["New", "Returning"], kind: "audience" },
];

export const emailCampaign: Lever[] = [
  { name: "Subject line", levels: ["Question", "Number", "Name", "Deadline"], kind: "offer" },
  { name: "Offer", levels: ["10% off", "Free shipping", "Free gift"], kind: "offer" },
  { name: "Send time", levels: ["Morning", "Midday", "Evening"], kind: "offer" },
  { name: "Length", levels: ["Short", "Long"], kind: "offer" },
  { name: "List", levels: ["Buyers", "Browsers", "Lapsed"], kind: "audience" },
];
