# Pearl Run

The merchant is coming. Students collect items on their phones, then decide whether to trade everything they have for a pearl. Use the choices they make to discuss Matthew 13:45–46.

[Host a round](https://pearl-run-production.up.railway.app/host) · [Join as a player](https://pearl-run-production.up.railway.app/) · [Teacher activity collection](https://sunday-school-activities.dave852.chatgpt.site/)

## Run a class

1. Open the host page, choose the round settings, and select **Create Room**. Leave that tab open. Share the join link displayed below the room code or give students the player URL and code.
2. Up to 30 students join on their phones. They can choose an avatar and enter a nickname or let the game assign one.
3. Select **Start Round**. Players can take or skip each offer and tap an item in their inventory to let it go. **Trigger Pearl** brings the merchant early. A student can buy the pearl with an empty inventory or trade their items in one step.
4. The round ends when the timer expires or the teacher selects **End round**. Ask, “Which good thing was hardest to give up? What gave the pearl its value to you?” Read Matthew 13:45–46 together.
5. Use **New Round** to play again with the same group, or **Close room** to dismiss the room.

Rooms, nicknames and scores live in server memory. A brief network interruption can recover the session while the tab stays open. Closing the room clears its game state. Restarting the server clears all rooms.

## Run your own server

Install Node.js 22 or later. From this directory, run:

```sh
npm ci --omit=dev
npm start
```

Visit <http://localhost:3000/host> on the host computer. On local Wi-Fi, players use the computer’s reachable network address. To share the room link on a LAN, open the host page using that same address.

For deployment, set this directory as the service root and run one Node service. The process listens on the host-provided `PORT` and serves its own player page, host page, and Socket.IO client. The health endpoint is `/health`.
