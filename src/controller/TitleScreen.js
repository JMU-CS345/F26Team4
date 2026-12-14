let gameState = "title";
let startButton;
let generateDungeonButton;
let seedEntryInput;
let generateSeedDungeonButton;
let fireButton;
let iceButton;
let mindButton;
let inventoryOpen;
let mageType;
let mageSelectError = "";
let startTime = 0;

let stepTimer;
let secs;
let enemiesKilled = 0;
let floorsCleared = 0;

let newButton;
let loadButton;
let ButCount = 0;
let deathButton;
let runtimeErrorMessage = "";

window.addEventListener("error", (event) => {
    runtimeErrorMessage = event.message || "Unknown JavaScript error";
});

function setup() {
    gameContainer = document.getElementById("game-container");
    const gameSize = getGameSize();
    createCanvas(gameSize.width, gameSize.height).parent(gameContainer);
    // Dungeon sprites are pixel art. Keep 16px source tiles crisp when they
    // are drawn into the larger room and tunnel cells.
    noSmooth();
    drawingContext.imageSmoothingEnabled = false;
    fill(0)

    //for sound stuff
    //masterGain = new p5.Gain();
    //masterGain.connect();

    seedInput = createInput("").parent(gameContainer);
    seedInput.attribute("readonly", "");
    seedInput.attribute("aria-label", "Dungeon seed. Select to copy.");
    seedInput.position(60, 12);
    seedInput.size(145, 24);
    seedInput.style("box-sizing", "border-box");
    seedInput.style("font-size", "14px");
    seedInput.style("color", "#ffffff");
    seedInput.style("background-color", "#111722");
    seedInput.style("border", "1px solid #718096");
    seedInput.mousePressed(() => seedInput.elt.select());
    seedInput.hide();

    const menuButtonWidth = Math.min(180, width - 32);
    startButton = createButton("START GAME").parent(gameContainer);
    startButton.size(menuButtonWidth, 40);
    startButton.position((width - menuButtonWidth) / 2, height * 0.58); //.58
    startButton.style("background-color", color(52, 235, 113));
    startButton.style("font-family", "Georgia")
    startButton.style('border-radius', '8px');
    startButton.style('cursor', 'pointer');

    generateDungeonButton = createButton("GENERATE DUNGEON").parent(gameContainer);
    generateDungeonButton.size(menuButtonWidth, 40);
    generateDungeonButton.position((width - menuButtonWidth) / 2, height * 0.68);
    generateDungeonButton.style("background-color", color(52, 180, 235));
    generateDungeonButton.style("cursor", "pointer");

    seedEntryInput = createInput("").parent(gameContainer);
    seedEntryInput.attribute("aria-label", "Enter a dungeon seed");
    seedEntryInput.attribute("placeholder", "Enter seed");
    seedEntryInput.position((width - menuButtonWidth) / 2, height * 0.76);
    seedEntryInput.size(menuButtonWidth, 34);
    seedEntryInput.style("box-sizing", "border-box");
    seedEntryInput.input(() => {
        mageSelectError = "";
    });

    generateSeedDungeonButton = createButton("GENERATE FROM SEED").parent(gameContainer);
    generateSeedDungeonButton.size(menuButtonWidth, 40);
    generateSeedDungeonButton.position((width - menuButtonWidth) / 2, height * 0.83);
    generateSeedDungeonButton.style("background-color", color(180, 130, 235));
    generateSeedDungeonButton.style("cursor", "pointer");

    fireButton = createButton("Fire Mage").parent(gameContainer);
    const mageButtonWidth = Math.min(180, (width - 32) / 3);
    const mageButtonGap = (width - mageButtonWidth * 3) / 4;
    fireButton.position(mageButtonGap, height / 2 + 75);
    fireButton.size(mageButtonWidth, 44);
    fireButton.style('background-color', '#db2626');

    iceButton = createButton("Ice Mage").parent(gameContainer);
    iceButton.position(mageButtonGap * 2 + mageButtonWidth, height / 2 + 75);
    iceButton.size(mageButtonWidth, 44);
    iceButton.style('background-color', '#58f8fd');

    mindButton = createButton("Mind Mage").parent(gameContainer);
    mindButton.position(mageButtonGap * 3 + mageButtonWidth * 2, height / 2 + 75);
    mindButton.size(mageButtonWidth, 44);
    mindButton.style('background-color', '#af4c4c');

    CreateOptionsButton()
    // OptionsButton.mousePressed(() => {
    //     gameState = "stats"

    OptionsButton.mousePressed(() => {
    if (gameState === "game") {
        gameState = "stats";
        save.hide();
        inventoryOpen.hide();
    } else if (gameState === "stats") {
        gameState = "game";
        save.show();
        inventoryOpen.show();
    }
});




    fireButton.mousePressed(() => { selectMage(MageClass.FIREMAGE) });
    iceButton.mousePressed(() => { selectMage(MageClass.ICEMAGE) });
    mindButton.mousePressed(() => { selectMage(MageClass.MINDMAGE) });
    fireButton.hide();
    iceButton.hide();
    mindButton.hide();

    startButton.mousePressed(() => {
        startButton.hide();
        newButton.show();
        loadButton.show();
    });

    newButton = createButton("NEW GAME").parent(gameContainer);
    newButton.size(width / 6, height / 10);
    newButton.position(width / 2 - newButton.width / 2 - width / 5, height / 2 + 50);
    newButton.style("background-color", color(52, 235, 113));
    newButton.style('cursor', 'pointer');
    newButton.hide();

    newButton.mousePressed(() => {
        generateDungeonButton.hide();
        seedEntryInput.hide();
        generateSeedDungeonButton.hide();
        mageSelectError = "";
        newButton.hide();
        loadButton.hide();
        fireButton.show();
        iceButton.show();
        mindButton.show();
        gameState = "mageSelect";
    });

    loadButton = createButton("LOAD GAME").parent(gameContainer);
    loadButton.size(width / 6, height / 10);
    loadButton.position(width / 2 - loadButton.width / 2 + width / 5, height / 2 + 50);
    loadButton.style("background-color", color(92, 176, 255));
    loadButton.style('cursor', 'pointer');
    loadButton.hide();

    loadButton.mousePressed(() => {
        saveButtons("LOAD");
        loadButton.hide();
        newButton.hide();
        gameState = "saveFiles";
    });

    /*generateDungeonButton.mousePressed(() => {
        selectMage(mageType || "fire");
    });*/

    generateSeedDungeonButton.mousePressed(() => {
        const seed = seedEntryInput.value().trim();
        if (seed.length === 0) {
            mageSelectError = "Enter a seed to generate a dungeon.";
            return;
        }
        //selectMage(mageType || "fire", seed);
    });

    generateDungeonButton.hide();
    generateSeedDungeonButton.hide();
    seedEntryInput.hide();

    deathButton = createButton("Main Menu");
    deathButton.position((width / 2) + 75, height * 0.55);
    deathButton.size(150, 75);
    deathButton.style("background-color", color(92, 176, 255));
    deathButton.style("font-family", '"Press Start 2P", monospace');
    deathButton.style("text-align", "center");
    deathButton.style('border-radius', '0');
    deathButton.style('cursor', 'pointer');
    deathButton.mousePressed(() => {
        deathButton.hide();
        setup();
        gameState = "title";
    });
    deathButton.hide();


    inventoryOpen = createButton("INVENTORY");
    inventoryOpen.size(width / 10, height / 20);
    inventoryOpen.position(0, inventoryOpen.height * 2);
    inventoryOpen.style("background-color", color(210, 247, 232));
    inventoryOpen.style("font-family", '"Press Start 2P", monospace');
    inventoryOpen.style("text-align", "center");
    inventoryOpen.style('border-radius', '0');
    inventoryOpen.style('cursor', 'pointer');
    inventoryOpen.hide();
    inventoryButton();

}

   

function layoutGameUI() {
    if (!startButton) {
        return;
    }

    const menuButtonWidth = Math.min(180, width - 32);
    startButton.size(menuButtonWidth, 40);
    startButton.position((width - menuButtonWidth) / 2, height * 0.58);
    generateDungeonButton.size(menuButtonWidth, 40);
    generateDungeonButton.position((width - menuButtonWidth) / 2, height * 0.68);
    seedEntryInput.position((width - menuButtonWidth) / 2, height * 0.76);
    seedEntryInput.size(menuButtonWidth, 34);
    generateSeedDungeonButton.size(menuButtonWidth, 40);
    generateSeedDungeonButton.position((width - menuButtonWidth) / 2, height * 0.83);

    const mageButtonWidth = Math.min(180, (width - 32) / 3);
    const mageButtonGap = (width - mageButtonWidth * 3) / 4;
    fireButton.position(mageButtonGap, height / 2 + 75);
    fireButton.size(mageButtonWidth, 44);
    iceButton.position(mageButtonGap * 2 + mageButtonWidth, height / 2 + 75);
    iceButton.size(mageButtonWidth, 44);
    mindButton.position(mageButtonGap * 3 + mageButtonWidth * 2, height / 2 + 75);
    mindButton.size(mageButtonWidth, 44);

    newButton.size(width / 6, height / 10);
    newButton.position(width / 2 - newButton.width / 2 - width / 5, height / 2 + 50);
    loadButton.size(width / 6, height / 10);
    loadButton.position(width / 2 - loadButton.width / 2 + width / 5, height / 2 + 50);
}

function draw() {
    if (runtimeErrorMessage) {
        drawRuntimeError(runtimeErrorMessage);
        return;
    }

    try {
        textFont("Press Start 2P");
        if (gameState === "title") {
            drawTitleScreen();
        } else if (gameState === "saveFiles") {
            drawSaveFiles();
        } else if (gameState === "mageSelect") {
            drawMageSelect();
        } else if (gameState === "game") {
            drawDungeon();
            if (player.health <= 0) {
                secs = captureTime();
                playerDeathStartedAt = millis();
                gameState = "dying";
            } else if (inventoryToggle) {
                drawInventory();
            }
        } else if (gameState === "dying") {
            drawDungeon();
            if (
                playerDeathStartedAt !== null &&
                millis() - playerDeathStartedAt >= 540
            ) {
                gameState = "dead";
            }
        } else if (gameState === "stats") {
            drawOptionsMenu();
        } else if (gameState === "dead") {
            deathButton.show();
            drawDeathScreen();
        }
    } catch (error) {
        console.error("Game draw failed:", error);
        runtimeErrorMessage = error.stack || error.message || String(error);
        drawRuntimeError(runtimeErrorMessage);
    }
}

function drawRuntimeError(message) {
    background(25, 12, 20);
    noStroke();
    fill(255, 220, 220);
    textAlign(LEFT, TOP);
    textSize(12);
    text(`Game error:\n${message}`, 16, 16, width - 32, height - 32);
}
