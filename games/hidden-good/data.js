const GAME_DATA = {
  title: {
    heading: "HIDDEN GOOD",
    subtitle: "Trace backward through pain to find purpose",
    buttonText: "Begin"
  },

  opening: {
    reference: "Genesis 50:20",
    text: "But as for you, ye thought evil against me; but God meant it unto good, to bring to pass, as it is this day, to save much people alive.",
    context: "Joseph speaks these words to his brothers — after decades of slavery, false accusation, and imprisonment. He stands before them as ruler of Egypt, the man who saved two nations from starvation.",
    prompt: "But how did we get here?",
    buttonText: "Trace the Thread"
  },

  levels: [
    {
      id: 4,
      title: "The Saving",
      subtitle: "Joseph saves Egypt and his family from famine",
      type: "chain",
      instruction: "Arrange these events in reverse order — from the blessing back to its hidden cause.",
      fragments: [
        { id: 0, text: "Joseph's family comes to Egypt and is saved from famine", order: 0 },
        { id: 1, text: "Seven years of famine devastate the land", order: 1 },
        { id: 2, text: "Joseph stores grain during seven years of plenty", order: 2 },
        { id: 3, text: "Pharaoh appoints Joseph ruler over all Egypt", order: 3 },
        { id: 4, text: "Joseph interprets Pharaoh's dreams about the coming famine", order: 4 }
      ],
      revelation: {
        insight: "Without the dungeon, there is no dream. Without the dream, there is no throne.",
        reference: "Genesis 41:16",
        scripture: "And Joseph answered Pharaoh, saying, It is not in me: God shall give Pharaoh an answer of peace."
      }
    },
    {
      id: 3,
      title: "The Prison",
      subtitle: "Joseph interprets dreams in prison, building the reputation that reaches Pharaoh",
      type: "wordReveal",
      instruction: "Reconstruct this passage by tapping a blank, then selecting the correct word.",
      passageSegments: [
        { type: "text", content: "And Joseph\u2019s master took him, and put him into the " },
        { type: "blank", answer: "prison", id: 0 },
        { type: "text", content: ", a place where the king\u2019s prisoners were bound: and he was there in the prison." },
        { type: "break" },
        { type: "text", content: "But the " },
        { type: "blank", answer: "LORD", id: 1 },
        { type: "text", content: " was with Joseph, and shewed him " },
        { type: "blank", answer: "mercy", id: 2 },
        { type: "text", content: ", and gave him " },
        { type: "blank", answer: "favour", id: 3 },
        { type: "text", content: " in the sight of the keeper of the prison." },
        { type: "break" },
        { type: "text", content: "And the keeper of the prison " },
        { type: "blank", answer: "committed", id: 4 },
        { type: "text", content: " to Joseph\u2019s hand all the prisoners that were in the prison; and whatsoever they did there, he was the doer of it." },
        { type: "break" },
        { type: "text", content: "The keeper of the prison looked not to any thing that was under his " },
        { type: "blank", answer: "hand", id: 5 },
        { type: "text", content: "; because the LORD was with him, and that which he did, the LORD made it to " },
        { type: "blank", answer: "prosper", id: 6 },
        { type: "text", content: "." }
      ],
      wordBank: {
        correct: ["prison", "LORD", "mercy", "favour", "committed", "hand", "prosper"],
        distractors: ["luck", "dungeon", "fate", "guard", "punished", "cursed", "forgotten"]
      },
      revelation: {
        insight: "Notice: this was the king\u2019s prison. Potiphar could have had Joseph killed. Instead, Joseph ended up in the one prison where he could meet Pharaoh\u2019s officials.",
        reference: "Genesis 39:21",
        scripture: "But the LORD was with Joseph, and shewed him mercy, and gave him favour in the sight of the keeper of the prison."
      }
    },
    {
      id: 2,
      title: "The Slave",
      subtitle: "Joseph thrives in Potiphar\u2019s house",
      type: "connectionWeb",
      instruction: "Tap one item from each column to draw a connection between matching pairs.",
      leftColumn: {
        title: "Skills Joseph Needed to Save Egypt",
        items: [
          { id: 0, text: "Managing a nation\u2019s grain supply" },
          { id: 1, text: "Speaking and reading Egyptian" },
          { id: 2, text: "Commanding respect from officials" },
          { id: 3, text: "Understanding agricultural cycles" },
          { id: 4, text: "Keeping precise records and accounts" }
        ]
      },
      rightColumn: {
        title: "What Happened at Potiphar\u2019s House",
        items: [
          { id: 0, text: "Ran all of Potiphar\u2019s household and fields" },
          { id: 1, text: "Immersed in Egyptian language daily" },
          { id: 2, text: "Earned complete trust from his master" },
          { id: 3, text: "Oversaw agricultural lands and harvests" },
          { id: 4, text: "Tracked inventory and household expenses" }
        ]
      },
      connections: [[0,0], [1,1], [2,2], [3,3], [4,4]],
      revelation: {
        insight: "The slavery WAS the apprenticeship.",
        reference: "Genesis 39:2\u20136",
        scripture: "And the LORD was with Joseph, and he was a prosperous man; and he was in the house of his master the Egyptian. And his master saw that the LORD was with him, and that the LORD made all that he did to prosper in his hand. And Joseph found grace in his sight, and he served him: and he made him overseer over his house, and all that he had he put into his hand."
      }
    },
    {
      id: 1,
      title: "The Dreamer",
      subtitle: "Joseph\u2019s gift of dreams",
      type: "mirror",
      instruction: "Study these four painful moments. Then match each pain to the purpose it made possible.",
      cards: [
        {
          id: 0,
          pain: "Joseph\u2019s brothers hated him for his dreams of sheaves and stars bowing down",
          purpose: "Those dreams revealed the gift of divine vision that would save two nations from starvation"
        },
        {
          id: 1,
          pain: "Sold into slavery by his own brothers at age seventeen",
          purpose: "Brought to the one country that would face the great famine \u2014 and needed saving"
        },
        {
          id: 2,
          pain: "Falsely accused by Potiphar\u2019s wife and thrown into prison",
          purpose: "Placed in the one prison where he would meet Pharaoh\u2019s cupbearer and baker"
        },
        {
          id: 3,
          pain: "Forgotten in prison for two full years after interpreting the cupbearer\u2019s dream",
          purpose: "Released at the exact moment Pharaoh needed a dream interpreter \u2014 not a day before"
        }
      ],
      revelation: {
        insight: "The gift that caused the suffering IS the gift that enabled the salvation.",
        reference: "Genesis 50:20",
        scripture: "But as for you, ye thought evil against me; but God meant it unto good, to bring to pass, as it is this day, to save much people alive."
      }
    }
  ],

  finale: {
    title: "The Thread",
    timelineEvents: [
      { label: "The Dreamer", summary: "A gift that made him hated" },
      { label: "The Slave", summary: "Slavery became apprenticeship" },
      { label: "The Prison", summary: "Injustice became opportunity" },
      { label: "The Saving", summary: "Pain became deliverance" }
    ],
    mainScripture: {
      reference: "D&C 122:7\u20138",
      text: "And if thou shouldst be cast into the pit, or into the hands of murderers, and the sentence of death passed upon thee; if thou be cast into the deep; if the billowing surge conspire against thee; if fierce winds become thine enemy; if the heavens gather blackness, and all the elements combine to hedge up the way; and above all, if the very jaws of hell shall gape open the mouth wide after thee, know thou, my son, that all these things shall give thee experience, and shall be for thy good."
    },
    theologicalNote: "This doesn\u2019t mean God caused Joseph\u2019s brothers to sin. It means God can weave purpose through pain, without endorsing the evil itself.",
    reflection: "Is there something hard in your life right now that you can\u2019t see the purpose of yet? Joseph couldn\u2019t see it either. Not for thirteen years.",
    supportingScripture: {
      reference: "2 Nephi 2:2",
      text: "Nevertheless, Jacob, my firstborn in the wilderness, thou knowest the greatness of God; and he shall consecrate thine afflictions for thy gain."
    }
  }
};
