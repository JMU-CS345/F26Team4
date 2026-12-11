let saveOne;
let saveTwo;
let saveThree;
let save;
let saveMenuOpen = false;
let saveMenuAction = "SAVE";

function saveButton() {
    save= createButton("SAVE").parent(gameContainer);
    save.size(width / 16, height / 20);
    save.position(0, save.height);
    save.style("background-color", color(210, 247, 232));
    save.style("text-align", "center");
    save.style('cursor', 'pointer');

    save.mousePressed(() => {
        if (saveMenuOpen) {
            saveOne.hide();
            saveTwo.hide();
            saveThree.hide();
            saveMenuOpen = false;
        } else {
            saveButtons("SAVE");
        }
    });
}

function saveButtons(action) {
    saveMenuAction = action;
    saveMenuOpen = true;

    if (saveOne) {
        saveOne.show();
        saveTwo.show();
        saveThree.show();
        return;
    }

    saveOne = createButton("SAVE ONE").parent(gameContainer);
    saveOne.size(width / 5, height / 8);
    saveOne.position(width / 2 - saveOne.width / 2, height * 1/4);
    saveOne.style("background-color", color(66, 135, 245));
    saveOne.style("text-align", "center");
    saveOne.style('cursor', 'pointer');

    saveOne.mousePressed(() => {
        if (saveMenuAction === "LOAD") {
            loadGame(0);
        } else {
            saveGame(0);
        }
    });

    saveTwo = createButton("SAVE TWO").parent(gameContainer);
    saveTwo.size(width / 5, height / 8);
    saveTwo.position(width / 2 - saveTwo.width / 2, height *  2/4);
    saveTwo.style("background-color", color(138, 67, 209));
    saveTwo.style("text-align", "center");
    saveTwo.style('cursor', 'pointer');

    saveTwo.mousePressed(() => {
        if (saveMenuAction === "LOAD") {
            loadGame(1);
        } else {
            saveGame(1);
        }
    });

    saveThree = createButton("SAVE THREE").parent(gameContainer);
    saveThree.size(width / 5, height / 8);
    saveThree.position(width / 2 - saveThree.width / 2, height * 3/4);
    saveThree.style("background-color", color(209, 56, 199));
    saveThree.style("text-align", "center");
    saveThree.style('cursor', 'pointer');

    saveThree.mousePressed(() => {
        if (saveMenuAction === "LOAD") {
            loadGame(2);
        } else {
            saveGame(2);
        }
    });
}

function saveGame(file) {
    let gameData = {
        mageType: mageType,
        seed: dungeonLayout.seed,
        inventory: inventory,
    }

    if (file === 0) {
        storeItem("saveOne", gameData);
    } else if (file === 1) {
        storeItem("saveTwo", gameData);
    } else if (file === 2) {
        storeItem("saveThree", gameData);
    }

    saveOne.hide();
    saveTwo.hide();
    saveThree.hide();
    saveMenuOpen = false;
}

function loadGame(file) {

    let save = "";

    if (file === 0) {
        save = "saveOne";
    } else if (file === 1) {
        save = "saveTwo";
    } else if (file === 2) {
        save = "saveThree";
    }

    let savedData = getItem(save);

    if (savedData !== null) {
        mageType = savedData.mageType;
        //inventory = savedData.inventory;
        selectMage(mageType, savedData.seed);
    } else {
        fireButton.show();
        iceButton.show();
        mindButton.show();
        gameState = "mageSelect";
    }

    saveOne.hide();
    saveTwo.hide();
    saveThree.hide();
    saveMenuOpen = false;
}
