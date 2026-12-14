describe("Mage class bonuses", function () {
    it("boosts ice healing and mana restoration by 25%", function () {
        const ice = new Player(MageClass.ICEMAGE);
        ice.health = 50;
        ice.heal(20);
        expect(ice.health).toBe(75);

        ice.mana = 0;
        expect(ice.restoreMana(40)).toBe(50);
        expect(ice.mana).toBe(50);
    });

    it("applies ice restoration bonus to fountain restoration", function () {
        window.sfxShrine = { rate: function () {}, play: function () {} };
        const ice = new Player(MageClass.ICEMAGE);
        ice.health = 10;
        const fountain = new Fountain(0, 0, 32);

        expect(fountain.restore(ice, "health")).toBe(true);
        expect(ice.health).toBe(60);
    });

    it("gives mind mages extra crit chance and doubles it on Precise Bolt", function () {
        const mind = new Player(MageClass.MINDMAGE);
        const fire = new Player(MageClass.FIREMAGE);
        const preciseBolt = SCROLL_MOVE_POOL.find((move) => move.id === "precise-bolt");

        expect(fire.getCritChance()).toBe(10);
        expect(mind.getCritChance()).toBe(30);
        expect(mind.getCritChance(preciseBolt)).toBe(60);
    });

    it("doubles crit chance on Precise Slash", function () {
        const mind = new Player(MageClass.MINDMAGE);
        const fire = new Player(MageClass.FIREMAGE);
        const preciseSlash = SCROLL_MOVE_POOL.find(
            (move) => move.id === "precise-slash"
        );

        expect(fire.getCritChance(preciseSlash)).toBe(20);
        expect(mind.getCritChance(preciseSlash)).toBe(60);
    });

    it("adds the class spell lists to the scroll pool", function () {
        const spellsFor = (mageClass) => SCROLL_MOVE_POOL.filter(
            (move) => move.category === "spell" && move.mageClass === mageClass
        );

        expect(spellsFor("fire").length).toBe(6);
        expect(spellsFor("ice").length).toBe(8);
        expect(spellsFor("mind").length).toBe(7);
        expect(SCROLL_MOVE_POOL.some((move) => move.id === "fire-blast")).toBe(true);
        expect(SCROLL_MOVE_POOL.some((move) => move.id === "winters-grasp")).toBe(true);
        expect(SCROLL_MOVE_POOL.some((move) => move.id === "mana-rend")).toBe(true);
    });

    it("allows all mage class spells in scroll rolls", function () {
        const moves = rollScrollMoves([], "fire", SCROLL_MOVE_POOL.length);
        const spellTypes = new Set(
            moves.filter((move) => move.mageClass).map((move) => move.mageClass)
        );

        expect(spellTypes.has("fire")).toBe(true);
        expect(spellTypes.has("ice")).toBe(true);
        expect(spellTypes.has("mind")).toBe(true);
    });

    it("provides the configured attack move pool", function () {
        const attacks = SCROLL_MOVE_POOL
            .filter((move) => move.category === "attack")
            .map((move) => move.id);

        expect(attacks).toEqual([
            "strike",
            "charge-strike",
            "mark",
            "counter",
            "siphon-strike",
            "perfected-strike",
            "precise-slash"
        ]);
    });

    it("uses the updated enemy health values", function () {
        expect(new Enemy(EnemiesClass.GOBLIN).maxHealth).toBe(150);
        expect(new Enemy(EnemiesClass.BAT).maxHealth).toBe(50);
        expect(new Enemy(EnemiesClass.SKELETON).maxHealth).toBe(175);
    });

    it("uses the dragon miniboss stats and rest state", function () {
        const dragon = new Enemy(EnemiesClass.DRAGON);

        expect(dragon.name).toBe("Dragon");
        expect(dragon.maxHealth).toBe(450);
        expect(dragon.attackPower).toBe(10);
        expect(dragon.spellPower).toBe(15);
        expect(dragon.critChance).toBe(0);
        expect(dragon.nextAttackType).toBe("physical");
        expect(dragon.restTurns).toBe(0);
    });

    it("describes Ice Shield's reduced self damage", function () {
        const iceShield = SCROLL_MOVE_POOL.find((move) => move.id === "ice-shield");
        expect(iceShield.effect).toContain("take 4 damage");
    });

    it("uses reduced base damage values for moves", function () {
        const damageOf = (id) => SCROLL_MOVE_POOL.find((move) => move.id === id).damage;

        expect(damageOf("strike")).toBe(25);
        expect(damageOf("charge-strike")).toBe(95);
        expect(damageOf("fire-blast")).toBe(25);
        expect(damageOf("ice-beam")).toBe(35);
        expect(damageOf("magic-missile")).toBe(45);
        expect(damageOf("unleash")).toBe(85);
        expect(damageOf("counter")).toBe(0);
    });
});
