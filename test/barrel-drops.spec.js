describe("Barrel drops", function () {
    let randomValue;

    beforeEach(function () {
        randomValue = 0;
        spyOn(Math, "random").and.callFake(() => randomValue);
    });

    function dropWithRoll(roll) {
        randomValue = roll;
        return rollBarrelDrop();
    }

    it("uses the defined drop rates", function () {
        expect(dropWithRoll(0.00).type).toBe("gold");
        expect(dropWithRoll(0.14).type).toBe("gold");
        expect(dropWithRoll(0.15).type).toBe("healthPotion");
        expect(dropWithRoll(0.19).type).toBe("healthPotion");
        expect(dropWithRoll(0.20).type).toBe("manaPotion");
        expect(dropWithRoll(0.24).type).toBe("manaPotion");
        expect(dropWithRoll(0.25).type).toBe("key");
        expect(dropWithRoll(0.27).type).toBe("key");
    });

    it("drops nothing for the remaining rolls", function () {
        expect(dropWithRoll(0.28)).toBeNull();
        expect(dropWithRoll(0.50)).toBeNull();
        expect(dropWithRoll(0.99)).toBeNull();
    });
});
