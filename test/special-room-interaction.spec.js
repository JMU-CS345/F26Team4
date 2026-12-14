describe("Special room interactions", function () {
    afterEach(function () {
        GAME_INTERACT_REQUESTED = false;
        MENU_CHOICE_REQUESTED = null;
    });

    for (const [name, createRoomObject] of [
        ["fountain", () => new Fountain(0, 0, 32)],
        ["altar", () => new Altar(0, 0, 32)]
    ]) {
        it(`leaves the ${name} menu when interaction is requested`, function () {
            const controller = new PlayerController(new Player(MageClass.FIREMAGE));
            controller.specialRoomChoice = createRoomObject();
            GAME_INTERACT_REQUESTED = true;

            controller.update(null);

            expect(controller.specialRoomChoice).toBeNull();
            expect(GAME_INTERACT_REQUESTED).toBe(false);
        });
    }
});
