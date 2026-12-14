describe("CombatController", function () {
    it("attacks a selected enemy regardless of distance", function () {
        const controller = new CombatController();
        const player = { xpos: 0, ypos: 0 };
        const enemy = {
            xpos: 1000,
            ypos: 0,
            health: 50,
            isAlive: true,
            takeDamage(amount) {
                this.health = Math.max(0, this.health - amount);
            }
        };

        expect(controller.playerAttack(player, [enemy], 20)).toBe(enemy);
        expect(enemy.health).toBe(30);
    });
});
