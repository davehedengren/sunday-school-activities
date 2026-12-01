# Sunday School activities

[Open the teacher page](https://sunday-school-activities.dave852.chatgpt.site/)

The teacher page includes two gameplay screenshots and teaching notes for each of the six games, plus a printable knot lesson. Students can play individual games on a phone. For multiplayer games, the teacher opens a room and students join from their own devices.

| Activity | In class |
| --- | --- |
| [Scripture Maze](https://sunday-school-activities.dave852.chatgpt.site/games/scripture-maze/) | Use the direction buttons or keyboard to reach the gold square. Try revealing the walls with each book separately, then ask what students could see with both. |
| [Host Pearl Run](https://pearl-run-production.up.railway.app/host) · [Join a room](https://pearl-run-production.up.railway.app/) | Students collect treasures before a merchant visits. After the round, ask which item was hardest to give up. Read Matthew 13:45–46. |
| [Anxiously Engaged](https://sunday-school-activities.dave852.chatgpt.site/games/anxiously-engaged/) | Give students two minutes to see how many points they can earn. Afterward, ask what they noticed on the way to work. Read Doctrine and Covenants 58:26–28. |
| [Hidden Good](https://sunday-school-activities.dave852.chatgpt.site/games/hidden-good/) | Begin with Genesis 50:20. Solve four puzzles tracing Joseph’s story backward, then discuss what he could see at the end that he couldn’t see from prison. |
| [Talk Me Through](https://talk-me-through-production.up.railway.app/#host) | One student sees a map and a teammate navigates the maze. Host a room for 2–20 students or [try it solo](https://talk-me-through-production.up.railway.app/#solo-tomb). The classroom server and offline kit are in the [game repository](https://github.com/davehedengren/talk-me-through). |
| [Host The Tetris of Babel](https://tetris-of-babel-production.up.railway.app/admin) · [Join a room](https://tetris-of-babel-production.up.railway.app/) | Project one board and have everyone vote on each falling piece. After a few turns, activate Babel to change the labels on students’ phones. Discuss Genesis 11:1–9. The [game repository](https://github.com/davehedengren/The_Tetris_of_Babel#run-locally) includes local setup instructions. |
| [The Knot You Can’t Tie](https://sunday-school-activities.dave852.chatgpt.site/downloads/the-knot-you-cant-tie.pdf) | For this 20-minute lesson on 2 Kings 22:8–11, bring a cord per student, tape, and the scroll cards on page two of the PDF. |

## Run the collection locally

From the repository root, run the following command, then open <http://localhost:8000/>.

```sh
python3 -m http.server 8000
```

The homepage, three individual games, and the PDF are static files. Each individual game folder includes instructions for teachers. For local multiplayer, see the [Pearl Run server instructions](services/pearl-run/README.md), the [Talk Me Through classroom kit](https://github.com/davehedengren/talk-me-through), or the [original Tetris of Babel game and setup instructions](https://github.com/davehedengren/The_Tetris_of_Babel).
