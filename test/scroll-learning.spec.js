describe("Scroll learning", function () {
    afterEach(function () {
        resetWorldDrops();
        GAME_INTERACT_REQUESTED = false;
        MENU_CHOICE_REQUESTED = null;
    });

    function createScrollDrop(moves) {
        return spawnWorldDrop(
            new DroppedItem("item", 0, 0, 0, new Scroll(moves), true)
        );
    }

    it("starts with the class spell and Strike", function () {
        expect(new Player(MageClass.FIREMAGE).learnedMoves.map((move) => move.id))
            .toEqual(["fire-blast", "strike"]);
        expect(new Player(MageClass.ICEMAGE).learnedMoves.map((move) => move.id))
            .toEqual(["ice-beam", "strike"]);
        expect(new Player(MageClass.MINDMAGE).learnedMoves.map((move) => move.id))
            .toEqual(["magic-missile", "strike"]);
    });

    it("rolls three unique unlearned choices for the mage class", function () {
        const player = new Player(MageClass.ICEMAGE);
        const moves = rollScrollMoves(
            player.learnedMoves,
            player.mageClass,
            3
        );

        expect(moves.length).toBe(3);
        expect(new Set(moves.map((move) => move.id)).size).toBe(3);
        for (const move of moves) {
            expect(player.learnedMoves.some((knownMove) => knownMove.id === move.id))
                .toBe(false);
        }
    });

    it("allows every mage class spell to appear on a scroll", function () {
        const moves = rollScrollMoves([], MageClass.FIREMAGE, SCROLL_MOVE_POOL.length);
        const spellTypes = new Set(
            moves.filter((move) => move.mageClass).map((move) => move.mageClass)
        );

        expect(spellTypes.has("fire")).toBe(true);
        expect(spellTypes.has("ice")).toBe(true);
        expect(spellTypes.has("mind")).toBe(true);
    });

    it("names scrolls Scroll of Knowledge", function () {
        const scroll = new Scroll(SCROLL_MOVE_POOL.slice(0, 3));

        expect(scroll.getName()).toBe("Scroll of Knowledge");
    });

    it("learns and consumes only the chosen move from three options", function () {
        const player = new Player(MageClass.FIREMAGE);
        const options = rollScrollMoves(player.learnedMoves, player.mageClass, 3);
        const drop = createScrollDrop(options);
        const controller = new PlayerController(player);
        controller.scrollMenu = { drop };
        MENU_CHOICE_REQUESTED = 2;

        controller.updateScrollMenu();

        expect(player.learnedMoves.some((knownMove) =>
            knownMove.id === options[1].id
        )).toBe(true);
        expect(player.learnedMoves.some((knownMove) =>
            knownMove.id === options[0].id
        )).toBe(false);
        expect(player.learnedMoves.some((knownMove) =>
            knownMove.id === options[2].id
        )).toBe(false);
        expect(worldDrops).not.toContain(drop);
        expect(controller.scrollMenu).toBeNull();
    });

    it("leaves the scroll in the world when the menu is closed", function () {
        const player = new Player(MageClass.FIREMAGE);
        const options = rollScrollMoves(player.learnedMoves, player.mageClass, 3);
        const drop = createScrollDrop(options);
        const controller = new PlayerController(player);
        controller.scrollMenu = { drop };
        MENU_CHOICE_REQUESTED = "cancel";

        controller.updateScrollMenu();

        expect(worldDrops).toContain(drop);
        expect(player.learnedMoves.some((knownMove) =>
            options.some((option) => option.id === knownMove.id)
        )).toBe(false);
        expect(controller.scrollMenu).toBeNull();
    });

    it("replaces the oldest learned move when a category is full", function () {
        const player = new Player(MageClass.FIREMAGE);
        const spells = SCROLL_MOVE_POOL.filter((move) =>
            move.category === "spell" && move.mageClass === "fire"
        ).filter((move) => move.id !== "fire-blast");
        player.learnCombatMove(spells[0]);
        player.learnCombatMove(spells[1]);
        const drop = createScrollDrop([spells[2]]);
        const controller = new PlayerController(player);
        controller.scrollMenu = { drop };
        MENU_CHOICE_REQUESTED = 1;

        controller.updateScrollMenu();

        expect(player.learnedMoves.some((knownMove) => knownMove.id === "fire-blast"))
            .toBe(true);
        expect(player.learnedMoves.some((knownMove) => knownMove.id === spells[0].id))
            .toBe(false);
        expect(player.learnedMoves.some((knownMove) => knownMove.id === spells[1].id))
            .toBe(true);
        expect(player.learnedMoves.some((knownMove) => knownMove.id === spells[2].id))
            .toBe(true);
        expect(worldDrops).not.toContain(drop);
    });
});
