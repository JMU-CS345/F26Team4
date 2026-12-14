# Sprint Review Report: Sprint _

*Copy this file into `scrum/review/` using your team's naming format. Fill in every field. Replace the italic guidance with your team's information. Due by 11:59 p.m. on the day of the review.*

---

## 1. Meeting Details

**Date:** _ 12/4/26

**Scrum Master:** _ Liam

**Attendees:** _ Liam, Jonah, Devon, Mark

**Absent:** _ Jack

**Presenter:** Liam

**Deployed build reviewed:** (https://jmu-cs345.github.io/F26Team4/)

**Release PR into `production`:** https://github.com/JMU-CS345/F26Team4/pull/67

---

## 2. Sprint Goal

*Tell the stakeholder whether the sprint delivered what it set out to.*

**The goal we set:** _ The goal of this sprint is to make a more visually appealing with art for the player and the environment. Engaging in combat with different weapons with a basic inventory for now is also a priority.

**Did we meet it?** *(Yes / Partly / No, and one sentence explaining why)*

_ Mostly, we have a visually appealing environment and a basic inventory, however the combat doesn't involve different weapons yet.

---

## 3. Committed Items: Done or Not Done

*Done means the item meets every point of your Definition of Done, including "works in the deployed build." There is no "mostly done."*

*The presenter credits the members who built each story during the demo.*

| Issue # | User story | Estimate | Owner | Done? | Built by |
|---------|------------|----------|-------|-------|----------|
|   5      |    Death Report Screen        |    3      |  Devon     |   X    |  Devon         |
|   20      |   Fighting Monsters         |    8      |  Liam     |    X   |   Liam        |
|    19     |   Player Stats         |   1       |  Mark     |  X     |   Mark        |
|   3      |   Health Bar         |     1     |  Devon     |   X    |   Devon        |
|   18      |   Inventory         |   8       |  Jonah     |   X    |   Jonah        |
|   4      |   Player Loot         |    5      |  Mark     |       |           |
|   52      |   Items         |    5      |  Jonah     |       |           |
|   53      |   Player/Enemy Sprites         |   5       |  Jack     |       |           |
|   54      |   Dungeon Sprites         |    5      |  Jack     |  X     |   Jack        |

---

## 4. Metrics

| | Points |
|---|---|
| Committed | 41 |
| Completed | 26 |
| Completion rate | 63% |

**Velocity history:**

| Sprint | Committed | Completed |
|--------|-----------|-----------|
| 1      |    15       |    15       |
| 2      |     26      |    18       |
| 3      |     41      |    26       |
| 4      |           |           |


**What explains the difference between committed and completed?** _
We naively expected to get a lot more work done over Thanksgiving break but we didn't do as much as we had hoped, so a lot of work was only done this past week.

---

## 5. Demo

*For each completed story, list the acceptance criteria and show that each one passed in the deployed build.*

*Presenter: be ready to explain and answer questions about every completed story, including work you didn't build.*

### Issue #5: Death Report Screen

- [X] When the player's health reaches 0, the death-report screen appears automatically.
- [X] The screen prominently shows the number of floors the player cleared (e.g., "Floors cleared: 4").
- [X] The screen includes a button or key prompt (e.g., "Press SPACE or click 'Try Again'") that returns the player to the title screen.
- [X] While the death screen is shown, all game logic (enemy movement, player input for movement/combat) is paused.
- [X] The floor count displayed equals the number of unique floors entered during that run — no off-by-one errors (e.g., dying on floor 3 without reaching the exit should show "Floors cleared: 2").

### Issue #20: Fighting Monsters

- [X] Given a player is in combat When the player attacks a monster The monster takes damage.

### Issue #19: Player Stats

- [X] Given the player starts a run, They are given a base stat in HP, Mana, Defense, and Speed.
- [X] Given the player selects a different mage type, when they start the game, then their base stats are unique.
- [X] Given the player finds a rare stat increasing loot, Their respective stat is permanently raised.

### Issue #3: Health Bar

- [X] Given the player is in combat When they are attacked by an enemy Then the health bar decreases by the damage they took
- [X] Given the player is in a run When they consume a healing item Then the health bar increases by the amount of health gained

### Issue #18: Inventory

- [X] Given that the player collects an item When they open their inventory Then the item is in an inventory slot
- [X] Given that the player is in their inventory When they select an item Then the item description appears
- [X] Given the selects an item in their inventory When they select a slot Then the item moves to that slot

### Issue #4: Player Loot

- [ ] Given the player defeats an enemy When the enemy drops loot The enemy will drop loot proportional to its difficulty.
- [ ] Given the player picks up loot When it's added to the inventory Then it will be added to the correct location in the inventory.

### Issue #52: Items

- [ ] Given a player is in a dungeon, when they equip a different weapon, their attack stats change accordingly.
- [ ] Given a player is in a dungeon, when they drink a potion, then their stats such as health and mana replenish.

### Issue #53: Player/Enemy Sprites

- [ ] Given the player is playing the game, the artwork of the player should be visually appealing
- [X] Given the player is playing the game, the artwork of the enemies should be visually appealing

### Issue #54: Dungeon Sprites

- [X] Given the player is in the dungeon, the artwork of the dungeon should be visually appealing

*(Repeat for each completed story.)*

---

## 6. Incomplete Work

*What happens to each item that is not done? Return it to the backlog and re-estimate it, even if the estimate stays the same. (Sprint 4: write "n/a")*

| Issue # | What remains | New estimate | Back in backlog? |
|---------|--------------|--------------|------------------|
|    4     |    Loot that can be picked up, enemies dropping loot          |     3         | [X]              |
|   52      |   Equip different weapons that change stats, drinking potions to replenish          |      3        | [X]              |
|   53      |   Player sprites           |    2          | [X]              |

---

## 7. Stakeholder Feedback

*Record what the instructor said: what they liked, what should change, and any new priorities. (Sprint 4: write "n/a")*

_ The instructor liked the sprites of the dungeon and the different enemies. They said we should prioritize polishing what we already have to make a clean "final" product, finish implementing the loot system, and add the mini boss.

---

## 8. Backlog Changes

*How did the backlog change in response to the feedback? (Sprint 4: write "n/a")*

**New stories added:** _ Polish UI.

**Priorities changed:** _ Focus on polishing up what we have

**Stories removed:** _

**If no change was needed, why not?** _

---

## 9. Quality

*Give the stakeholder an honest picture of the build's quality.*

**CI status on `production`:** passing

**Number of specs:** _ 1

**Known bugs in the deployed build:** _ 0

---

## 10. Checklist

- [X] Demo given from the deployed GitHub Pages build
- [X] Demo given by one presenter, crediting the members who built each story
- [X] Release PR merged before the review begins
- [X] Every committed item marked Done or Not Done
- [X] Every item marked Done has all its acceptance criteria checked in section 5
- [X] Metrics filled in, with the committed/completed difference explained
- [X] Stakeholder feedback recorded (Sprint 4: n/a)
- [X] Backlog updated, or the reason no change was needed explained (Sprint 4: n/a)
- [X] Report committed to `scrum/review/` via pull request by 11:59 p.m. on the day of the review
