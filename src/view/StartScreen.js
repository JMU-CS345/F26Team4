let titleSize = 50;
let titleIncrease = true;
let titleAngle = 0;
let titleRotate = true;

function drawTitleScreen() {
    const uiScale = getUIScale();
    background(85, 85, 85);
    for (let y = 0; y < height; y++) {
        n = map(y, 0, height, 0, 1);
        let newColor = lerpColor(color(75, 75, 75), color(135, 135, 135), n);
        stroke(newColor);
        line(0, y, width, y);
    }

    push();
    angleMode(DEGREES);
    textAlign(CENTER, CENTER);
    translate(width / 2, height / 3);

    titleSize = constrain(titleSize, 45 * uiScale, 55 * uiScale);
    if (titleSize >= 55 * uiScale) {
        titleIncrease = false;
    } else if (titleSize <= 45 * uiScale) {
        titleIncrease = true;
    }

    if (titleIncrease) {
        titleSize += 0.4 * uiScale;
    } else {
        titleSize -= 0.4 * uiScale;
    }

    if (titleAngle >= 10) {
        titleRotate = false;
    } else if (titleAngle <= -10) {
        titleRotate = true;
    }

    if (titleRotate) {
        rotate(titleAngle += 0.2);
    } else {
        rotate(titleAngle -= 0.2);
    }

    textSize(titleSize);
    fill(200, 20, 240);
    stroke(50, 20, 100);
    strokeWeight(6 * uiScale);
    text("MageQuest", 0, 0);
    pop();

    if (mageSelectError) {
        fill(255);
        noStroke();
        textAlign(CENTER, CENTER);
        textSize(16 * uiScale);
        text(mageSelectError, width / 2, height * 0.92);
    }
}

function drawMageSelect() {
    const uiScale = getUIScale();
    background(110, 110, 110);
    textAlign(CENTER, CENTER);

    textSize(48 * uiScale);
    text("Choose a Mage Type", width / 2, height / 3);
    if (mageSelectError) {
        fill(255, 220, 220);
        noStroke();
        textAlign(CENTER, CENTER);
        textSize(14 * uiScale);
        text(mageSelectError, width / 2, height * 0.88, width - 32 * uiScale, 60 * uiScale);
    }
}

/*function drawMainGame() {
    fireButton.hide();
    iceButton.hide();
    mindButton.hide();

    if (mageType === "fire") {
        background(199, 38, 6);
    }
    else if (mageType === "ice") {
        background(45, 247, 244);
    }

}*/

function drawSaveFiles() {
    background(52, 203, 237);
}


function selectMage(type, seed = Date.now(), learnedMoveIds = null) {
    mageType = type;
    mageSelectError = "";


    try {
        setupDungeon(seed);
        if (Array.isArray(learnedMoveIds)) {
            const availableMoves = new Map(
                [...player.learnedMoves, ...SCROLL_MOVE_POOL]
                    .map((move) => [move.id, move])
            );
            const restoredMoves = [];
            for (const moveId of learnedMoveIds) {
                const move = availableMoves.get(moveId);
                if (
                    !move ||
                    restoredMoves.some((knownMove) => knownMove.id === move.id) ||
                    restoredMoves.filter((knownMove) =>
                        knownMove.category === move.category
                    ).length >= 3
                ) {
                    continue;
                }
                restoredMoves.push({ ...move });
            }
            if (restoredMoves.length > 0) {
                player.learnedMoves = restoredMoves;
            }
        }
        //player = new Player(mageType, "Mage", 100, 100);
        playerController = new PlayerController(player);
        playerView = createPlayerView(mageType);
        enemyView = new EnemyView(enemySpriteSheets, playerView.shadowSheet);
        dungeonView = new DungeonView();
        startButton.hide();
        generateDungeonButton.hide();
        seedEntryInput.hide();
        generateSeedDungeonButton.hide();
        fireButton.hide();
        iceButton.hide();
        mindButton.hide();
        startTime = millis();
        gameState = "game";
        console.log("Selected:", mageType);
        saveButton();
        gameState = "game";
    } catch (error) {
        console.error("Could not start the dungeon:", error);
        mageSelectError = `Could not generate dungeon: ${error.message}`;
        gameState = "mageSelect";
    }
}

function drawHealthBar(x, y, w, h, health, maxHealth, uiScale = getUIScale()) {
    // background (empty) bar
    fill(60, 60, 60);
    noStroke();
    rect(x, y, w, h);

    // health portion, proportional
    const ratio = Math.max(0, health) / maxHealth;
    const healthColor = ratio > 0.5 ? [76, 175, 80]
        : ratio > 0.25 ? [255, 193, 7]
            : [244, 67, 54];
    fill(healthColor[0], healthColor[1], healthColor[2]);
    rect(x, y, w * ratio, h);

    // border
    stroke(0);
    strokeWeight(1.5 * uiScale);
    noFill();
    rect(x, y, w, h);
}

function drawManaBar(x, y, w, h, mana, maxMana, uiScale = getUIScale()) {
    // background (empty) bar
    fill(60, 60, 60);
    noStroke();
    rect(x, y, w, h);

    // mana portion, proportional
    const ratio = Math.max(0, mana) / maxMana;
    fill(12, 200, 250);
    rect(x, y, w * ratio, h);

    // border
    stroke(0);
    strokeWeight(1.5 * uiScale);
    noFill();
    rect(x, y, w, h);
}
