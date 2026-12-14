let player;
let playerController;
let playerView;
let level;
let dungeonLayout;
let dungeonView;
let dungeonGeometry;
let seedInput;
let enemies = [];
let activeCombatEnemy = null;
let activeCombatEnemies = [];
let enemyView;
let enemyController;
let enemyApproach = null;
let dungeonTileset;
let bossIcon;
let fountainTileset;
let usedFountainTileset;
let altarTileset;
let usedAltarTileset;
let shopTileset;
let shopkeeperTileset;
let weaponsTileset;
let armorTileset;
let scrollTileset;
let enemySpriteSheets = {};
let mageSpriteSheets = {};
let gameContainer;
let combatController;
let lastPlayerRoomId = null;

const GAME_ASPECT_RATIO = 16 / 9;
const UI_REFERENCE_WIDTH = 1280;
const UI_REFERENCE_HEIGHT = 720;

let combatActive = false;
let playerTurn = false;
let pendingCombatAction = null;
let combatHistory = [];
let combatTurnCount = 0;
let lastPlayerActionDealtDamage = null;
let enemyActionPending = false;
let enemyTurnQueue = [];
let activeEnemyTurn = null;
let enemyTurnPhase = "";
let playerMagicProjectile = null;
let fireBlastAnimation = null;
let mindSpellAnimation = null;
let selectedCombatTarget = null;
let hoveredCombatTarget = null;
let playerDeathStartedAt = null;
const COMBAT_HISTORY_LIMIT = 8;

const ENEMY_AGGRO_RANGE = 100;
const ENEMY_TURN_DELAY = 200;
const IGNITE_TURNS = 2;
const ICE_SHIELD_SELF_DAMAGE = 4;

let statChangeSnapshot = null;
let statChangePopups = [];
const STAT_CHANGE_POPUP_DURATION = 1200;

let victoryPending = false;
let victoryStats = null;
let visitedRoomIds = new Set();
let gameStats = {
  enemiesDefeated: 0,
  damageDealt: 0,
  damageTaken: 0,
  turnsTaken: 0,
  potionsUsed: 0
};

function resetRunStats() {
  victoryPending = false;
  victoryStats = null;
  visitedRoomIds = new Set();
  gameStats = {
    enemiesDefeated: 0,
    damageDealt: 0,
    damageTaken: 0,
    turnsTaken: 0,
    potionsUsed: 0
  };
  enemiesKilled = 0;
  floorsCleared = 0;
}

const SPECIAL_ROOM_SPAWNERS = Object.freeze({
  fountain: (centerX, centerY, size) => new Fountain(centerX, centerY, size),
  altar: (centerX, centerY, size) => new Altar(centerX, centerY, size)
});

function getCombatTargets() {
  return combatActive
    ? activeCombatEnemies.filter((enemy) => enemy.isAlive)
    : [];
}

function addCombatHistory(entry) {
  combatHistory.push(entry);
  if (combatHistory.length > COMBAT_HISTORY_LIMIT) {
    combatHistory.splice(0, combatHistory.length - COMBAT_HISTORY_LIMIT);
  }
}

function resetPlayerCombatBuffs() {
  if (!player) return;
  player.frostWard = false;
  player.iceShield = false;
  player.focusCrit = false;
  player.combatPowerBoost = 0;
  player.counterStance = false;
  player.chargedAttack = null;
  player.lastCombatMoveId = null;
  player.perfectedStrikeStreak = 0;
  player.scorchplateTriggered = false;
  player.delayedSpell = null;
}

function startPlayerTurn() {
  playerTurn = true;
  combatTurnCount += 1;
  if (gameStats) {
    gameStats.turnsTaken += 1;
  }
  if (player) {
    player.counterStance = false;
  }
  addCombatHistory("Your turn.");
  executeChargedAttack();
}

function recordPlayerCombatMove(move) {
  if (!player || !move) return;
  if (move.id === "perfected-strike") {
    player.perfectedStrikeStreak =
      player.lastCombatMoveId === "perfected-strike"
        ? (player.perfectedStrikeStreak || 0) + 1
        : 1;
  } else {
    player.perfectedStrikeStreak = 0;
  }
  player.lastCombatMoveId = move.id;
}

function executeChargedAttack() {
  const charged = player?.chargedAttack;
  if (!charged) return;
  player.chargedAttack = null;
  const { move, target } = charged;
  if (!combatActive || !target || !target.isAlive) {
    addCombatHistory("Charge Strike fizzles.");
    return;
  }
  const damage = combatMoveDamage(move, target);
  const result = resolveEnemyDamage(target, damage, { move });
  addCombatHistory(
    `Charge Strike: ${target.name} takes ${result.dealt} damage` +
    `${result.crit ? " (Critical!)" : ""}.`
  );
  if (!target.isAlive) {
    addCombatHistory(`${target.name} is defeated.`);
  } else {
    applyWeaponOnHitEffects(target, move);
    if (!target.isAlive) {
      addCombatHistory(`${target.name} is defeated.`);
    } else {
      triggerBrandIfActive(target);
    }
  }
  lastPlayerActionDealtDamage = result.dealt > 0;
}

function getPlayerCritChance(move) {
  if (typeof player.getCritChance === "function") {
    return player.getCritChance(move);
  }
  let chance = player.critChance || 0;
  if (player.mageClass === MageClass.MINDMAGE) chance += 20;
  if (move?.critChanceMultiplier) chance *= move.critChanceMultiplier;
  return Math.min(100, chance);
}

function shouldPlayerCrit(move) {
  if (player.focusCrit) {
    player.focusCrit = false;
    return true;
  }
  return Math.random() * 100 < getPlayerCritChance(move);
}

function getEnemyDamageTakenMultiplier(enemy) {
  return enemy?.psychicTurns > 0 ? 1.25 : 1;
}

function getEnemyDamageDealtMultiplier(enemy) {
  let multiplier = 1;
  if (enemy?.psychicTurns > 0) multiplier *= 0.75;
  if (enemy?.coldFrontTurns > 0) multiplier *= 0.7;
  return multiplier;
}

function resolveEnemyDamage(enemy, rawDamage, options = {}) {
  if (!enemy || !enemy.isAlive || rawDamage <= 0) {
    return { dealt: 0, crit: false };
  }
  const { move = null, canCrit = true, sourceType = null } = options;
  let finalDamage = rawDamage * getEnemyDamageTakenMultiplier(enemy);
  const crit = canCrit && shouldPlayerCrit(move);
  if (crit) finalDamage *= 2;
  finalDamage = Math.max(1, Math.round(finalDamage));
  const previousHealth = enemy.health;
  const resolvedSource = sourceType ||
    (move?.category === "attack"
      ? "attack"
      : move?.category === "spell"
        ? "spell"
        : "effect");
  enemy.takeDamage(finalDamage, {
    move,
    sourceType: resolvedSource,
    byPlayer: Boolean(move)
  });
  const dealt = Math.round(previousHealth - enemy.health);
  if (dealt > 0 && gameStats) {
    gameStats.damageDealt += dealt;
  }
  return { dealt, crit };
}

function countEnemyDebuffs(enemy) {
  if (!enemy) return 0;
  return [
    enemy.igniteTurns > 0,
    enemy.burnTurns > 0,
    enemy.freezeTurns > 0,
    enemy.frostbiteActive,
    enemy.brandActive,
    enemy.markActive,
    enemy.coldFrontTurns > 0,
    enemy.psychicTurns > 0,
    enemy.poisonTurns > 0,
    enemy.skipMoves > 0,
    enemy.skipNextTurn
  ].filter(Boolean).length;
}

function applyPoison(enemy, damage = 10, turns = 3) {
  if (!enemy || !enemy.isAlive) return false;
  enemy.poisonTurns = Math.max(enemy.poisonTurns || 0, turns);
  enemy.poisonDamage = Math.max(enemy.poisonDamage || 0, damage);
  addCombatHistory(`${enemy.name} is poisoned.`);
  return true;
}

function handleEnemyDefeated(enemy, context = {}) {
  if (!player || !enemy) return;
  if (gameStats) {
    gameStats.enemiesDefeated += 1;
  }
  enemiesKilled += 1;
  if (enemy.enemyClass === EnemiesClass.DRAGON) {
    victoryPending = true;
  }
  const magic = inventory.get(Magic);
  const melee = inventory.get(Melee);

  if (magic?.spellKillsBonus) {
    const cap = magic.spellKillsBonusCap || 10;
    const kills = Math.min(cap, (magic.kills || 0) + 1);
    if (kills !== magic.kills) {
      magic.kills = kills;
      player.updateStats();
      addCombatHistory(`${magic.getName()} gains +1 spell power (${kills}/${cap}).`);
    }
  }

  if (
    context.byPlayer &&
    context.sourceType === "spell" &&
    magic?.spellKillHeal
  ) {
    const previousHealth = player.health;
    player.heal(magic.spellKillHeal);
    const healed = Math.round(player.health - previousHealth);
    if (healed > 0) {
      addCombatHistory(`${magic.getName()} heals you for ${healed} HP.`);
    }
  }

  if (
    context.byPlayer &&
    context.sourceType === "attack" &&
    melee?.attackKillHeal
  ) {
    const previousHealth = player.health;
    player.heal(melee.attackKillHeal);
    const healed = Math.round(player.health - previousHealth);
    if (healed > 0) {
      addCombatHistory(`${melee.getName()} heals you for ${healed} HP.`);
    }
  }
}

function applyWeaponOnHitEffects(target, move) {
  if (!target?.isAlive || move?.category !== "attack") return;
  const melee = inventory.get(Melee);
  if (!melee) return;

  if (
    melee.igniteChanceOnAttack &&
    Math.random() < melee.igniteChanceOnAttack
  ) {
    applyIgnite(target);
    addCombatHistory(`${melee.getName()} ignites ${target.name}.`);
  }
  if (!target.isAlive) return;

  if (
    melee.poisonChanceOnAttack &&
    Math.random() < melee.poisonChanceOnAttack
  ) {
    applyPoison(
      target,
      melee.poisonDamage || 10,
      melee.poisonTurns || 3
    );
    addCombatHistory(`${melee.getName()} poisons ${target.name}.`);
  }
  if (!target.isAlive) return;

  if (
    melee.freezeChanceOnAttack &&
    Math.random() < melee.freezeChanceOnAttack
  ) {
    freezeEnemy(target);
    addCombatHistory(`${melee.getName()} freezes ${target.name}.`);
  }
}

function handleArmorOnHitEffects(attacker, sourceType) {
  if (!player || !attacker?.isAlive) return;
  const armor = inventory.get(Armor);
  if (!armor) return;

  if (armor.reflectDamageOnHit) {
    const result = resolveEnemyDamage(attacker, armor.reflectDamageOnHit, {
      canCrit: false
    });
    addCombatHistory(
      `Thornmail deals ${result.dealt} damage to ${attacker.name}.`
    );
    if (!attacker.isAlive) {
      addCombatHistory(`${attacker.name} is defeated.`);
      return;
    }
  }

  if (!attacker.isAlive) return;

  if (
    armor.freezeAttackerChance &&
    Math.random() < armor.freezeAttackerChance
  ) {
    freezeEnemy(attacker);
    addCombatHistory(`${armor.getName()} freezes ${attacker.name}.`);
  }

  if (!attacker.isAlive) return;

  if (
    armor.scorchplate &&
    sourceType === "attack" &&
    !player.scorchplateTriggered
  ) {
    player.scorchplateTriggered = true;
    applyIgnite(attacker);
    addCombatHistory(`${armor.getName()} ignites ${attacker.name}.`);
  }

  if (!attacker.isAlive) return;

  if (
    armor.poisonAttackerChance &&
    sourceType === "attack" &&
    Math.random() < armor.poisonAttackerChance
  ) {
    applyPoison(
      attacker,
      armor.poisonDamage || 10,
      armor.poisonTurns || 3
    );
    addCombatHistory(`${armor.getName()} poisons ${attacker.name}.`);
  }
}

function restorePlayerMana(amount, label = "") {
  const restored = typeof player.restoreMana === "function"
    ? player.restoreMana(amount)
    : Math.min(player.maxMana, player.mana + amount) - player.mana;
  if (restored > 0 && label) {
    addCombatHistory(`${label} restores ${Math.round(restored)} mana.`);
  }
  return restored;
}

function applyIgnite(enemy, options = {}) {
  if (!enemy || !enemy.isAlive) return false;
  enemy.igniteTurns = IGNITE_TURNS;
  addCombatHistory(`${enemy.name} is ignited.`);
  if (options.fromFireSpell && player.mageClass === MageClass.FIREMAGE) {
    restorePlayerMana(10, "Ignite");
  }
  return true;
}

function freezeEnemy(enemy) {
  if (!enemy || !enemy.isAlive) return false;
  const alreadyFrozen = enemy.freezeTurns > 0;
  enemy.freezeTurns = Math.max(enemy.freezeTurns || 0, 1);
  addCombatHistory(`${enemy.name} is frozen.`);
  if (!alreadyFrozen && enemy.frostbiteActive) {
    const result = resolveEnemyDamage(enemy, 15, { canCrit: false });
    addCombatHistory(`Frostbite deals ${result.dealt} damage to ${enemy.name}.`);
    if (!enemy.isAlive) addCombatHistory(`${enemy.name} is defeated.`);
  }
  return true;
}

function tryIceSpellFreeze(target) {
  if (
    player.mageClass !== MageClass.ICEMAGE ||
    !target ||
    !target.isAlive
  ) {
    return;
  }
  if (Math.random() < 0.2) {
    freezeEnemy(target);
  }
}

function triggerBrandIfActive(enemy) {
  if (!enemy || !enemy.isAlive || !enemy.brandActive) return;
  const brandDamage = enemy.brandDamage || 50;
  const brandedIgnites = enemy.brandIgnites;
  enemy.brandActive = false;
  enemy.brandDamage = 0;
  enemy.brandIgnites = false;
  const result = resolveEnemyDamage(enemy, brandDamage, { canCrit: false });
  addCombatHistory(`Brand detonates on ${enemy.name} for ${result.dealt} damage.`);
  if (!enemy.isAlive) {
    addCombatHistory(`${enemy.name} is defeated.`);
    return;
  }
  if (brandedIgnites) {
    applyIgnite(enemy, { fromFireSpell: true });
  }
}

function triggerMarkIfActive(enemy) {
  if (!enemy || !enemy.isAlive || !enemy.markActive) return;
  const markDamage = enemy.markDamage || 30;
  enemy.markActive = false;
  enemy.markDamage = 0;
  const result = resolveEnemyDamage(enemy, markDamage, { canCrit: false });
  addCombatHistory(`Mark detonates on ${enemy.name} for ${result.dealt} damage.`);
  if (!enemy.isAlive) {
    addCombatHistory(`${enemy.name} is defeated.`);
  }
}

function advanceEnemyTurnDebuffs(enemy) {
  if (!enemy) return;
  if (enemy.psychicTurns > 0) enemy.psychicTurns -= 1;
  if (enemy.coldFrontTurns > 0) enemy.coldFrontTurns -= 1;
}

function handleFireSpellIgnite(target, move, wasIgnited) {
  if (!target || !target.isAlive) return;
  if (!wasIgnited) {
    applyIgnite(target, { fromFireSpell: true });
    return;
  }
  target.igniteTurns = 0;
  if (move.igniteBonus) return;
  const result = resolveEnemyDamage(target, 25, { canCrit: false });
  addCombatHistory(`Ignited ${target.name} takes ${result.dealt} damage.`);
  if (!target.isAlive) {
    addCombatHistory(`${target.name} is defeated.`);
    return;
  }
  applyIgnite(target, { fromFireSpell: true });
}

function getSelectedCombatTarget() {
  const targets = getCombatTargets();

  if (targets.length === 0) {
    selectedCombatTarget = null;
    return null;
  }

  if (!targets.includes(selectedCombatTarget)) {
    selectedCombatTarget = targets.reduce((closest, enemy) => {
      const enemyDistance = Math.hypot(
        player.xpos - enemy.xpos,
        player.ypos - enemy.ypos
      );
      const closestDistance = Math.hypot(
        player.xpos - closest.xpos,
        player.ypos - closest.ypos
      );

      return enemyDistance < closestDistance ? enemy : closest;
    });
  }

  return selectedCombatTarget;
}

function getGameSize() {
  const viewportAspectRatio = windowWidth / windowHeight;
  if (viewportAspectRatio > GAME_ASPECT_RATIO) {
    return { width: Math.floor(windowHeight * GAME_ASPECT_RATIO), height: windowHeight };
  }
  return { width: windowWidth, height: Math.floor(windowWidth / GAME_ASPECT_RATIO) };
}

function getUIScale() {
  return constrain(
    Math.min(width / UI_REFERENCE_WIDTH, height / UI_REFERENCE_HEIGHT),
    0.5,
    2
  );
}

function windowResized() {
  const gameSize = getGameSize();
  resizeCanvas(gameSize.width, gameSize.height);
  if (typeof drawingContext !== "undefined") {
    drawingContext.imageSmoothingEnabled = false;
  }
  if (typeof layoutGameUI === "function") {
    layoutGameUI();
  }
}

function preload() {
  dungeonTileset = loadImage("assets/Dungeon_Tileset.png");
  bossIcon = loadImage("assets/Boss_Icon.png");
  fountainTileset = loadImage("assets/Speciel_Room/fountain.png");
  usedFountainTileset = loadImage("assets/Speciel_Room/used_fountain.png");
  altarTileset = loadImage("assets/Speciel_Room/alter.png");
  usedAltarTileset = loadImage("assets/Speciel_Room/used_alter.png");
  shopTileset = loadImage("assets/shop.png");
  shopkeeperTileset = loadImage("assets/shopkeeper.png");
  weaponsTileset = loadImage("assets/weapons.png");
  armorTileset = loadImage("assets/armor_black_outline.png");
  scrollTileset = loadImage("assets/Scroll.png");
  enemySpriteSheets = {
    bat: loadImage("assets/Enemies/Bat.png"),
    goblin: loadImage("assets/Enemies/Goblin.png"),
    skeleton: loadImage("assets/Enemies/Skeleton.png"),
    dragon: loadImage("assets/Enemies/Dragon.png")
  };

  mageSpriteSheets = {
    fire: loadMageSpriteSet("Fire_Mage_Sheets"),
    ice: loadMageSpriteSet("Ice_Mage_Sheets"),
    mind: loadMageSpriteSet("Mind_Mage_Sheets")
  };
  window.sfxBarrel = loadSound('assets/Sound_Files/woodHit.ogg');
  window.sfxChest = loadSound('assets/Sound_Files/chestOpen.mp3');
  window.sfxStep = loadSound('assets/Sound_Files/footStep.wav');
  window.sfxShrine = loadSound('assets/Sound_Files/shrineUse.wav');
  window.sfxPotion = loadSound('assets/Sound_Files/potionDrink.wav');

  //sfxBarrel = loadSound('assets/Sound_Files/woodHit.ogg');
  //console.log("after loadSound:", sfxBarrel);
  //sfxChest = loadSound('assets/Sound_Files/chestOpen.mp3');
  //sfxStep = loadSound('assets/Sound_Files/footStep.wav');
}

function loadMageSpriteSet(folder) {
  const basePath = `assets/${folder}`;
  return {
    idle: loadImage(`${basePath}/idle_with_staff.png`),
    walk: loadImage(`${basePath}/walk_with_staff.png`),
    attack: loadImage(`${basePath}/cast_spell_with_staff.png`),
    hurt: loadImage(`${basePath}/hurt_with_staff.png`),
    death: loadImage(`${basePath}/death_with_staff.png`),
    shadow: loadImage(`${basePath}/shadow_static.png`)
  };
}

function createPlayerView(mageClass) {
  const sheets = mageSpriteSheets[mageClass];
  if (!sheets) {
    throw new RangeError(`No sprite sheets are configured for mage type: ${mageClass}`);
  }
  return new PlayerView(
    sheets.idle,
    sheets.walk,
    sheets.attack,
    sheets.shadow,
    sheets.hurt,
    sheets.death
  );
}

function createSpecialRoomObjects(dungeonLayout, positions) {
  const availableSpawnerTypes = Object.keys(SPECIAL_ROOM_SPAWNERS);
  const specialRooms = dungeonLayout.rooms.filter((room) => room.type === "special");
  const objects = [];

  for (let index = specialRooms.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [specialRooms[index], specialRooms[swapIndex]] =
      [specialRooms[swapIndex], specialRooms[index]];
  }

  for (const room of specialRooms) {
    if (availableSpawnerTypes.length === 0) continue;

    const spawnerIndex = Math.floor(Math.random() * availableSpawnerTypes.length);
    const [spawnerType] = availableSpawnerTypes.splice(spawnerIndex, 1);
    const position = positions[room.id];
    objects.push(SPECIAL_ROOM_SPAWNERS[spawnerType](
      position.x + room.width / 2,
      position.y + room.height / 2,
      DungeonRooms.gridCellSize * 2
    ));
  }

  return objects;
}

function createShopObjects(dungeonLayout, positions) {
  return dungeonLayout.rooms
    .filter((room) => room.type === "shop")
    .map((room) => new Shop(room, positions[room.id]));
}

function createShopDoors(dungeonLayout, positions) {
  return dungeonLayout.rooms
    .filter((room) => room.type === "shop")
    .flatMap((room) => {
      const entranceSide = room.tunnelSides[0];
      const doorway = room.tunnels.find((tunnel) => tunnel.side === entranceSide);
      if (!doorway) return [];
      const position = positions[room.id];
      return [new LockedDoor(
        entranceSide,
        position.x + doorway.x,
        position.y + doorway.y,
        doorway.width,
        doorway.height
      )];
    });
}

function setupDungeon(seed = Date.now(), options = {}) {
  resetWorldDrops();
  resetRunStats();
  dungeonLayout = DungeonGenorator.generate({
    seed,
    ...options,
    roomCount: 10
  });

  const positions = Object.fromEntries(dungeonLayout.rooms.map((room) => [
    room.id,
    {
      x: room.gridPosition.x * DungeonRooms.placementGridCellSize,
      y: room.gridPosition.y * DungeonRooms.placementGridCellSize
    }
  ]));
  const specialRoomObjects = createSpecialRoomObjects(dungeonLayout, positions);
  const shops = createShopObjects(dungeonLayout, positions);
  const shopDoors = createShopDoors(dungeonLayout, positions);
  const tunnels = [];

  for (const connection of dungeonLayout.connections) {
    const fromRoom = dungeonLayout.rooms.find((room) => room.id === connection.fromRoomId);
    const toRoom = dungeonLayout.rooms.find((room) => room.id === connection.toRoomId);
    if (!fromRoom || !toRoom) {
      throw new RangeError("Generated connections must reference existing rooms");
    }
    const fromTunnel = fromRoom.tunnels.find((tunnel) => tunnel.side === connection.fromSide);
    const toTunnel = toRoom.tunnels.find((tunnel) => tunnel.side === connection.toSide);
    if (!fromTunnel || !toTunnel) {
      throw new RangeError("Connected rooms must contain the selected tunnel sides");
    }

    const fromPosition = positions[fromRoom.id];
    const toPosition = positions[toRoom.id];
    const horizontal = connection.fromSide === "east" || connection.fromSide === "west";
    if (horizontal && fromTunnel.height !== toTunnel.height ||
      !horizontal && fromTunnel.width !== toTunnel.width) {
      throw new RangeError("Connected room tunnel openings must have matching widths");
    }

    if (connection.fromSide === "east") {
      tunnels.push({
        x: fromPosition.x + fromRoom.width,
        y: fromPosition.y + fromTunnel.y,
        width: fromTunnel.length + toTunnel.length,
        height: fromTunnel.height
      });
    } else if (connection.fromSide === "west") {
      tunnels.push({
        x: toPosition.x + toRoom.width,
        y: fromPosition.y + fromTunnel.y,
        width: fromTunnel.length + toTunnel.length,
        height: fromTunnel.height
      });
    } else if (connection.fromSide === "south") {
      tunnels.push({
        x: fromPosition.x + fromTunnel.x,
        y: fromPosition.y + fromRoom.height,
        width: fromTunnel.width,
        height: fromTunnel.length + toTunnel.length
      });
    } else {
      tunnels.push({
        x: fromPosition.x + fromTunnel.x,
        y: toPosition.y + toRoom.height,
        width: fromTunnel.width,
        height: fromTunnel.length + toTunnel.length
      });
    }
  }

  const worldWalls = dungeonLayout.rooms.flatMap((room) => {
    const position = positions[room.id];
    return room.walls.map((wall) => Object.assign(new Wall(
      position.x + wall.xpos,
      position.y + wall.ypos,
      wall.width,
      wall.height
    ), {
      spriteSide: wall.spriteSide || "interior",
      wallShape: wall.wallShape,
      background: wall.background,
      touchingWalls: wall.touchingWalls
    }));
  });
  const roomWalls = [...worldWalls];
  const visibleWalls = [...worldWalls];
  for (const [index, tunnel] of tunnels.entries()) {
    const connection = dungeonLayout.connections[index];
    const fromRoom = dungeonLayout.rooms.find((room) => room.id === connection.fromRoomId);
    const toRoom = dungeonLayout.rooms.find((room) => room.id === connection.toRoomId);
    const tunnelWallThickness = Math.min(fromRoom.gridCellSize, toRoom.gridCellSize);
    const horizontal = tunnel.width > tunnel.height;
    const tunnelWalls = [];
    const wallSegmentSize = DungeonRooms.gridCellSize;
    if (horizontal) {
      for (let offset = 0; offset < tunnel.width; offset += wallSegmentSize) {
        const segmentWidth = Math.min(wallSegmentSize, tunnel.width - offset);
        tunnelWalls.push(
          Object.assign(new Wall(
            tunnel.x + offset,
            tunnel.y - tunnelWallThickness,
            segmentWidth,
            tunnelWallThickness
          ), { spriteSide: "tunnel-top" }),
          Object.assign(new Wall(
            tunnel.x + offset,
            tunnel.y + tunnel.height,
            segmentWidth,
            tunnelWallThickness
          ), { spriteSide: "tunnel-bottom" })
        );
      }
    } else {
      for (let offset = 0; offset < tunnel.height; offset += wallSegmentSize) {
        const segmentHeight = Math.min(wallSegmentSize, tunnel.height - offset);
        tunnelWalls.push(
          Object.assign(new Wall(
            tunnel.x - tunnelWallThickness,
            tunnel.y + offset,
            tunnelWallThickness,
            segmentHeight
          ), { spriteSide: "tunnel-left" }),
          Object.assign(new Wall(
            tunnel.x + tunnel.width,
            tunnel.y + offset,
            tunnelWallThickness,
            segmentHeight
          ), { spriteSide: "tunnel-right" })
        );
      }
    }
    worldWalls.push(...tunnelWalls);
    visibleWalls.push(...tunnelWalls);
  }

  const width = Math.max(...dungeonLayout.rooms.map((room) =>
    positions[room.id].x + room.width
  ));
  const height = Math.max(...dungeonLayout.rooms.map((room) =>
    positions[room.id].y + room.height
  ));
  const cobwebSize = DungeonRooms.gridCellSize;
  const decorationTileKey = (x, y) => `${x},${y}`;
  const barrelTileKeys = new Set(dungeonLayout.rooms.flatMap((room) => {
    const position = positions[room.id];
    return room.barrelSpawnPoints.map((point) => decorationTileKey(
      position.x + point.x - cobwebSize / 2,
      position.y + point.y - cobwebSize / 2
    ));
  }));
  const placedDecorations = [];
  const roomAtDecorationTile = (x, y) => {
    const centerX = x + cobwebSize / 2;
    const centerY = y + cobwebSize / 2;
    return dungeonLayout.rooms.find((room) => {
      const position = positions[room.id];
      return centerX >= position.x && centerX < position.x + room.width &&
        centerY >= position.y && centerY < position.y + room.height;
    });
  };
  const canPlaceDecoration = (x, y) => {
    if (barrelTileKeys.has(decorationTileKey(x, y))) {
      return false;
    }
    const centerX = x + cobwebSize / 2;
    const centerY = y + cobwebSize / 2;
    const minSpacing = cobwebSize * 3;
    return placedDecorations.every((decoration) =>
      Math.hypot(centerX - decoration.x, centerY - decoration.y) >= minSpacing
    );
  };
  const registerDecoration = (x, y) => {
    const room = roomAtDecorationTile(x, y);
    placedDecorations.push({
      x: x + cobwebSize / 2,
      y: y + cobwebSize / 2,
      roomId: room?.id ?? null
    });
  };
  const isFloorTile = (x, y) => {
    const insideArea = (areaX, areaY, areaWidth, areaHeight) =>
      x >= areaX && y >= areaY &&
      x + cobwebSize <= areaX + areaWidth &&
      y + cobwebSize <= areaY + areaHeight;
    const inRoom = dungeonLayout.rooms.some((room) => {
      const position = positions[room.id];
      return insideArea(position.x, position.y, room.width, room.height);
    });
    const inTunnel = tunnels.some((tunnel) =>
      insideArea(tunnel.x, tunnel.y, tunnel.width, tunnel.height)
    );
    if (!inRoom && !inTunnel) {
      return false;
    }
    const overlapsWall = worldWalls.some((otherWall) =>
      x < otherWall.xpos + otherWall.width &&
      x + cobwebSize > otherWall.xpos &&
      y < otherWall.ypos + otherWall.height &&
      y + cobwebSize > otherWall.ypos
    );
    return !overlapsWall;
  };
  const cobwebs = worldWalls.flatMap((wall) => {
    const candidates = [
      { x: wall.xpos - cobwebSize, flipX: true },
      { x: wall.xpos + wall.width, flipX: false }
    ].filter((candidate) =>
      isFloorTile(candidate.x, wall.ypos) &&
      canPlaceDecoration(candidate.x, wall.ypos)
    );
    if (candidates.length === 0 || Math.random() >= 0.02) {
      return [];
    }
    const candidate = candidates[Math.floor(Math.random() * candidates.length)];
    registerDecoration(candidate.x, wall.ypos);
    return [{
      x: candidate.x,
      y: wall.ypos,
      size: cobwebSize,
      sx: Math.random() < 0.5 ? 64 : 80,
      sy: 96,
      flipX: candidate.flipX
    }];
  });
  const torches = roomWalls.flatMap((wall) => {
    const hasFloorUnderneath = isFloorTile(
      wall.xpos,
      wall.ypos + wall.height
    );
    if (!hasFloorUnderneath || !canPlaceDecoration(wall.xpos, wall.ypos) ||
      Math.random() >= 0.06) {
      return [];
    }
    registerDecoration(wall.xpos, wall.ypos);
    const unlit = Math.random() < 0.3;
    return [{
      x: wall.xpos + wall.width / 2,
      y: wall.ypos + wall.height / 2,
      size: DungeonRooms.gridCellSize,
      unlit,
      animationOffset: Math.random() * 640
    }];
  });
  const sideTorches = worldWalls.flatMap((wall) => {
    const candidates = [
      { x: wall.xpos - cobwebSize, flipX: true },
      { x: wall.xpos + wall.width, flipX: false }
    ].filter((candidate) =>
      isFloorTile(candidate.x, wall.ypos) &&
      canPlaceDecoration(candidate.x, wall.ypos)
    );
    if (candidates.length === 0 || Math.random() >= 0.06) {
      return [];
    }
    const candidate = candidates[Math.floor(Math.random() * candidates.length)];
    registerDecoration(candidate.x, wall.ypos);
    const unlit = Math.random() < 0.3;
    return [{
      x: candidate.x + cobwebSize / 2,
      y: wall.ypos + cobwebSize / 2,
      size: cobwebSize,
      unlit,
      side: true,
      flipX: candidate.flipX,
      animationOffset: Math.random() * 640
    }];
  });
  for (const room of dungeonLayout.rooms) {
    if (placedDecorations.some((decoration) => decoration.roomId === room.id)) {
      continue;
    }
    const roomWallsForDecor = roomWalls.filter((wall) =>
      roomAtDecorationTile(wall.xpos, wall.ypos)?.id === room.id
    );
    const candidates = [];
    for (const wall of roomWallsForDecor) {
      if (isFloorTile(wall.xpos, wall.ypos + wall.height) &&
        canPlaceDecoration(wall.xpos, wall.ypos)) {
        candidates.push({ type: "torch", x: wall.xpos, y: wall.ypos });
      }
      for (const candidate of [
        { x: wall.xpos - cobwebSize, flipX: true },
        { x: wall.xpos + wall.width, flipX: false }
      ]) {
        if (isFloorTile(candidate.x, wall.ypos) &&
          canPlaceDecoration(candidate.x, wall.ypos) &&
          roomAtDecorationTile(candidate.x, wall.ypos)?.id === room.id) {
          candidates.push({ type: "cobweb", ...candidate, y: wall.ypos });
        }
      }
    }
    if (candidates.length === 0) {
      continue;
    }
    const candidate = candidates[Math.floor(Math.random() * candidates.length)];
    if (candidate.type === "torch") {
      torches.push({
        x: candidate.x + cobwebSize / 2,
        y: candidate.y + cobwebSize / 2,
        size: cobwebSize,
        unlit: Math.random() < 0.3,
        animationOffset: Math.random() * 640
      });
    } else {
      cobwebs.push({
        x: candidate.x,
        y: candidate.y,
        size: cobwebSize,
        sx: Math.random() < 0.5 ? 64 : 80,
        sy: 96,
        flipX: candidate.flipX
      });
    }
    registerDecoration(candidate.x, candidate.y);
  }
  const barrels = dungeonLayout.rooms.flatMap((room) => {
    const position = positions[room.id];
    const appearances = [
      { spriteX: 16, spriteFlipX: false },
      { spriteX: 16, spriteFlipX: true },
      { spriteX: 32, spriteFlipX: false },
      { spriteX: 32, spriteFlipX: true }
    ];
    for (let index = appearances.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(Math.random() * (index + 1));
      [appearances[index], appearances[swapIndex]] =
        [appearances[swapIndex], appearances[index]];
    }
    return room.barrelSpawnPoints.map((point, index) => {
      const size = DungeonRooms.gridCellSize;
      return new Barrel(
        position.x + point.x - size / 2,
        position.y + point.y - size / 2,
        size,
        appearances[index % appearances.length]
      );
    });
  });
  let chestIndex = 0;
  const chestCategories = shuffleChestLootCategories();
  const chests = dungeonLayout.rooms.flatMap((room) => {
    if (!room.chestSpawnPoint) {
      return [];
    }
    const position = positions[room.id];
    const size = DungeonRooms.gridCellSize;
    const category = chestCategories[
      chestIndex % chestCategories.length
    ];
    chestIndex += 1;
    const chest = room.type === "lockedChest"
      ? new LockedChest(
        position.x + room.width / 2,
        position.y + room.height / 2,
        size,
        category
      )
      : new Chest(
        position.x + room.width / 2,
        position.y + room.height / 2,
        size,
        false,
        category
      );
    return [chest];
  });
  dungeonGeometry = {
    positions,
    tunnels,
    specialRoomObjects,
    shops,
    shopDoors,
    visibleWalls,
    barrels,
    chests,
    drops: worldDrops,
    cobwebs,
    torches: [...torches, ...sideTorches],
    width,
    height
  };
  level = new Level(width, height, [
    ...worldWalls,
    ...barrels,
    ...chests,
    ...specialRoomObjects,
    ...shops,
    ...shopDoors
  ]);

  const startRoom = dungeonLayout.rooms[0];
  const startPosition = positions[startRoom.id];

  player = new Player(
    mageType,
    "Mage",
    startPosition.x + startRoom.width / 2,
    startPosition.y + startRoom.height / 2
  );
  lastPlayerRoomId = startRoom.id;
  if (visitedRoomIds) visitedRoomIds.add(startRoom.id);
  player.keys = 1;

  statChangeSnapshot = null;
  statChangePopups = [];
  player.speed = 3.2;
  playerController = new PlayerController(player);
  playerView = createPlayerView(mageType);
  combatController = new CombatController();
  enemyController = new EnemyController(ENEMY_AGGRO_RANGE);
  enemyView = new EnemyView(enemySpriteSheets, playerView.shadowSheet);
  dungeonView = new DungeonView();
  playerDeathStartedAt = null;

  enemies = [];

  for (const room of dungeonLayout.rooms) {
    const roomPosition = dungeonGeometry.positions[room.id];

    if (room.type === "miniboss" && room.minibossSpawnPoint) {
      const spawnX = roomPosition.x + room.minibossSpawnPoint.x;
      const spawnY = roomPosition.y + room.minibossSpawnPoint.y;
      const dragon = new Enemy(EnemiesClass.DRAGON, spawnX, spawnY);
      dragon.radius = 28;
      dragon.roomId = room.id;
      dragon.spawnX = spawnX;
      dragon.spawnY = spawnY;
      dragon.speed = 0.5;
      dragon.aggroGroupId = `${room.id}:miniboss`;
      dragon.aggroX = spawnX;
      dragon.aggroY = spawnY;
      dragon.isMiniboss = true;
      dragon.nextAttackType = "physical";
      enemies.push(dragon);
      continue;
    }

    if (room.type !== "enemy") continue;

    for (const point of room.enemySpawnPoints) {
      const spawnX = roomPosition.x + point.x;
      const spawnY = roomPosition.y + point.y;
      const enemyUnits = point.enemyUnits || 1;
      const aggroGroupId = `${room.id}:${point.x}:${point.y}`;
      const unitOffsets = enemyUnits === 2
        ? [{ x: -8, y: -8 }, { x: 8, y: 8 }]
        : [{ x: 0, y: 0 }];
      const addSpawnedEnemy = (enemy, x, y) => {
        enemy.roomId = room.id;
        enemy.spawnX = x;
        enemy.spawnY = y;
        enemy.speed = 0.5;
        enemy.aggroGroupId = aggroGroupId;
        enemy.aggroX = spawnX;
        enemy.aggroY = spawnY;
        enemies.push(enemy);
      };

      for (let unitIndex = 0; unitIndex < enemyUnits; unitIndex += 1) {
        const unitOffset = unitOffsets[unitIndex];
        const unitX = spawnX + unitOffset.x;
        const unitY = spawnY + unitOffset.y;
        const roll = Math.floor(Math.random() * 3);

        if (roll === 0 || roll === 1) {
          const enemyType = roll === 0
            ? EnemiesClass.GOBLIN
            : EnemiesClass.SKELETON;
          addSpawnedEnemy(new Enemy(enemyType, unitX, unitY), unitX, unitY);
          continue;
        }

        const batPairOffsets = [
          [{ x: 0, y: -9 }, { x: 0, y: 9 }],
          [{ x: -9, y: 0 }, { x: 9, y: 0 }],
          [{ x: -8, y: -8 }, { x: 8, y: 8 }],
          [{ x: -8, y: 8 }, { x: 8, y: -8 }]
        ];
        const validPair = (offsets) => offsets.every((offset) => {
          const x = unitX + offset.x;
          const y = unitY + offset.y;
          const insideRoom =
            x - 8 >= roomPosition.x &&
            x + 8 <= roomPosition.x + room.width &&
            y - 8 >= roomPosition.y &&
            y + 8 <= roomPosition.y + room.height;
          const clearOfOtherEnemies = enemies.every((other) =>
            !other.isAlive ||
            Math.hypot(x - other.xpos, y - other.ypos) >= 8 + other.radius
          );
          return insideRoom &&
            clearOfOtherEnemies &&
            level.canOccupyCircle(x, y, 8);
        });
        const batOffsets = batPairOffsets.find(validPair) || batPairOffsets[0];
        for (const offset of batOffsets) {
          const x = unitX + offset.x;
          const y = unitY + offset.y;
          const bat = new Enemy(EnemiesClass.BAT, x, y);
          bat.radius = 8;
          addSpawnedEnemy(bat, x, y);
        }
      }
    }
  }

  
  

  combatActive = false;
  playerTurn = false;
  pendingCombatAction = null;
  combatHistory = [];
  combatTurnCount = 0;
  lastPlayerActionDealtDamage = null;
  enemyActionPending = false;
  activeCombatEnemy = null;
  activeCombatEnemies = [];
  enemyApproach = null;
  resetPlayerCombatBuffs();
  
  playerMagicProjectile = null;
  fireBlastAnimation = null;
  mindSpellAnimation = null;
  selectedCombatTarget = null;
  

  for (const enemy of enemies) {
    enemy.speed = 0.5;
  }

  seedInput.value(String(dungeonLayout.seed));
  seedInput.show();
  seedInput.hide();

}

function reportEnemyAggro() {
  if (combatActive) return;

  const aggro = enemyController.update(enemies, player, level);
  if (!aggro) return;

  activeCombatEnemy = aggro.enemy;
  activeCombatEnemies = aggro.enemies;
  for (const enemy of activeCombatEnemies) {
    enemy.facingTarget = player;
    enemy.aggroAlertStartedAt = millis();
  }
  combatActive = true;
  playerTurn = false;
  pendingCombatAction = null;
  combatHistory = [];
  combatTurnCount = 0;
  lastPlayerActionDealtDamage = null;
  resetPlayerCombatBuffs();
  enemyActionPending = false;
  enemyApproach = {
    targets: enemyController.getFormationTargets(
      activeCombatEnemies,
      player,
      playerController.facing,
      level
    ),
    startedAt: millis(),
    stalledFrames: 0
  };
  selectedCombatTarget = null;

  console.log(
    `[Combat started] ${activeCombatEnemies.map((enemy) => enemy.name).join(", ")}`
  );
  addCombatHistory(
    `Combat starts: ${activeCombatEnemies.map((enemy) => enemy.name).join(", ")}`
  );
}

function moveEnemyTowardFormationTarget(enemy, target, groupMembers) {
  const dx = target.x - enemy.xpos;
  const dy = target.y - enemy.ypos;
  const distance = Math.hypot(dx, dy);
  if (distance === 0) return 0;
  const previousX = enemy.xpos;
  const previousY = enemy.ypos;

  const group = new Set(groupMembers);
  const canMoveTo = (x, y) => {
    if (!level.canOccupyCircle(x, y, enemy.radius, enemy)) {
      return false;
    }

    const minimumPlayerDistance = enemy.radius + player.radius;
    const candidatePlayerDistance = Math.hypot(
      x - player.xpos,
      y - player.ypos
    );
    const currentPlayerDistance = Math.hypot(
      enemy.xpos - player.xpos,
      enemy.ypos - player.ypos
    );
    if (
      candidatePlayerDistance < minimumPlayerDistance &&
      candidatePlayerDistance <= currentPlayerDistance
    ) {
      return false;
    }

    return enemies.every((other) => {
      if (!other.isAlive || other === enemy) return true;

      const minimumDistance = enemy.radius + other.radius;
      const candidateDistance = Math.hypot(
        x - other.xpos,
        y - other.ypos
      );
      if (!group.has(other)) {
        return candidateDistance >= minimumDistance;
      }

      const currentDistance = Math.hypot(
        enemy.xpos - other.xpos,
        enemy.ypos - other.ypos
      );
      return candidateDistance >= minimumDistance ||
        candidateDistance > currentDistance;
    });
  };

  const stepX = dx / distance * enemy.speed;
  const stepY = dy / distance * enemy.speed;
  if (canMoveTo(enemy.xpos + stepX, enemy.ypos)) {
    enemy.xpos += stepX;
  }
  if (canMoveTo(enemy.xpos, enemy.ypos + stepY)) {
    enemy.ypos += stepY;
  }

  return Math.hypot(
    enemy.xpos - previousX,
    enemy.ypos - previousY
  );
}

function triggerVictory() {
  if (!player) return;
  const elapsedSeconds = typeof millis === "function" && Number.isFinite(startTime)
    ? Math.max(0, Math.floor((millis() - startTime) / 1000))
    : 0;
  victoryStats = {
    timeSeconds: elapsedSeconds,
    enemiesDefeated: gameStats?.enemiesDefeated ?? enemiesKilled ?? 0,
    damageDealt: Math.round(gameStats?.damageDealt || 0),
    damageTaken: Math.round(gameStats?.damageTaken || 0),
    turnsTaken: gameStats?.turnsTaken || 0,
    potionsUsed: gameStats?.potionsUsed || 0,
    roomsExplored: visitedRoomIds ? visitedRoomIds.size : 0,
    gold: player.gold || 0,
    mageClass: player.mageClass || ""
  };
  victoryPending = false;
  gameState = "victory";
  combatActive = false;
  playerTurn = false;
  pendingCombatAction = null;
  enemyActionPending = false;
  enemyTurnQueue = [];
  activeEnemyTurn = null;
  enemyApproach = null;
  if (typeof save !== "undefined" && save) save.hide();
  if (typeof exitButton !== "undefined" && exitButton) exitButton.hide();
  if (typeof victoryButton !== "undefined" && victoryButton) {
    victoryButton.show();
  }
}

function handleEnemyRoomEntry(previousX, previousY) {
  const room = dungeonLayout.rooms.find((candidate) => {
    const position = dungeonGeometry.positions[candidate.id];

    return player.xpos >= position.x &&
      player.xpos < position.x + candidate.width &&
      player.ypos >= position.y &&
      player.ypos < position.y + candidate.height;
  });

  // Keep the last room while the player travels through a tunnel.
  if (!room || room.id === lastPlayerRoomId) return;

  lastPlayerRoomId = room.id;
  if (visitedRoomIds) visitedRoomIds.add(room.id);
  player.combatCameraOffsetY = 0;
  if (room.type !== "enemy" && room.type !== "miniboss") return;

  const dx = player.xpos - previousX;
  const dy = player.ypos - previousY;

  // If the player entered vertically, move them farther into the room.
  if (Math.abs(dy) > Math.abs(dx)) {
    const inwardY = player.ypos + Math.sign(dy) * 45;
    if (level.canOccupyCircle(player.xpos, inwardY, player.radius, player)) {
      player.ypos = inwardY;
    }
    if (dy > 0) {
      player.combatCameraOffsetY = -24;
    }
  }
}

function drawDungeon() {
  angleMode(RADIANS);

  const previousPlayerX = player.xpos;
  const previousPlayerY = player.ypos;

  playerController.update(level, enemies, combatActive || gameState === "dying");
  handleEnemyRoomEntry(previousPlayerX, previousPlayerY);

  reportEnemyAggro();
  updateEnemies();
  updateEnemyApproach();
  updateEnemyTurnAnimation();
  updatePlayerMagicProjectile();
  updateFireBlastAnimation();
  updateMindSpellAnimation();
  updateStatChangePopups();
  background(37, 19, 26);
  updateHoveredCombatTarget();
  dungeonView.draw(
    dungeonLayout,
    dungeonGeometry,
    player,
    playerView,
    dungeonGeometry.visibleWalls,
    enemies,
    enemyView,
    playerController.nearbyInteractable,
    playerController.specialRoomChoice,
    statChangePopups,
    playerController.shopMenu,
    enemyController.getAggroAreas(enemies),
    level,
    playerController.scrollMenu
  );
  drawCombatMenu();
  drawCombatHistory();

  const uiScale = getUIScale();
  const barWidth = Math.min(360 * uiScale, width - 50 * uiScale);
  const healthBarX = 13 * uiScale;
  const manaBarX = healthBarX;
  const manaBarWidth = barWidth * 0.75;
  const barHeight = 24 * uiScale;
  const panelPadding = 8 * uiScale;
  const panelBottomMargin = 4 * uiScale;
  const manaBarY = height - panelBottomMargin - panelPadding - barHeight;
  const healthBarY = manaBarY - barHeight - 5 * uiScale;
  const currentHealth = Math.max(0, Math.round(player.health));
  const currentMana = Math.max(0, Math.round(player.mana));
  drawResourcePanel(healthBarY, barWidth, uiScale, panelPadding, panelBottomMargin);
  drawResourceCounters(healthBarY, uiScale);
  drawHealthBar(healthBarX, healthBarY, barWidth, barHeight, currentHealth, player.maxHealth, uiScale);
  drawManaBar(manaBarX, manaBarY, manaBarWidth, barHeight, currentMana, player.maxMana, uiScale);

  push();
  textAlign(LEFT, CENTER);
  textSize(14 * uiScale);
  stroke(0);
  strokeWeight(1.5 * uiScale);
  fill(255);
  text(`${currentHealth}/${Math.round(player.maxHealth)}`, healthBarX + 6 * uiScale, healthBarY + barHeight / 2);
  text(`${currentMana}/${Math.round(player.maxMana)}`, manaBarX + 6 * uiScale, manaBarY + barHeight / 2);
  pop();

  drawEquipmentPanel();
}

function drawResourcePanel(healthBarY, barWidth, uiScale, padding, bottomMargin) {
  const iconSize = 36 * uiScale;
  const top = healthBarY - iconSize - 6 * uiScale - padding;
  const bottom = height - bottomMargin;
  const x = 4 * uiScale;
  const panelWidth = Math.min(width - 32 * uiScale, barWidth + padding * 2 + 2 * uiScale);
  const panelHeight = bottom - top;

  push();
  rectMode(CORNER);
  strokeWeight(2 * uiScale);
  stroke(120, 96, 148);
  fill(22, 15, 28, 238);
  rect(x, top, panelWidth, panelHeight);
  noFill();
  stroke(167, 181, 202, 70);
  strokeWeight(uiScale);
  rect(
    x + 3 * uiScale,
    top + 3 * uiScale,
    panelWidth - 6 * uiScale,
    panelHeight - 6 * uiScale
  );
  pop();
}

function combatMenuLayout(uiScale = getUIScale()) {
  const panelWidth = Math.min(460 * uiScale, width - 16 * uiScale);
  const panelHeight = 178 * uiScale;
  const padding = 10 * uiScale;
  const columnGap = 6 * uiScale;
  const slotWidth = (panelWidth - padding * 2 - columnGap * 2) / 3;
  const slotHeight = 32 * uiScale;
  const x = (width - panelWidth) / 2;
  const y = height - panelHeight - 4 * uiScale;

  return {
    panelWidth,
    panelHeight,
    padding,
    columnGap,
    slotWidth,
    slotHeight,
    x,
    y,
    magicSlotsY: y + 47 * uiScale,
    physicalSlotsY: y + 96 * uiScale,
    potionButtonsY: y + 140 * uiScale,
    potionButtonHeight: 24 * uiScale
  };
}

function combatMenuSlots(layout) {
  const definitions = ["spell", "attack"].flatMap((category) => {
    const categoryMoves = player.learnedMoves.filter(
      (move) => move.category === category
    );
    return Array.from({ length: 3 }, (_, index) => ({
      category,
      move: categoryMoves[index] || null
    }));
  });

  return definitions.map((slot, index) => {
    const column = index % 3;
    const rowY = index < 3 ? layout.magicSlotsY : layout.physicalSlotsY;
    return {
      ...slot,
      name: slot.move ? slot.move.name : "Empty",
      action: slot.move ? slot.move.category : null,
      index: column,
      x: layout.x + layout.padding +
        column * (layout.slotWidth + layout.columnGap),
      y: rowY,
      width: layout.slotWidth,
      height: layout.slotHeight
    };
  });
}

function isMindSpellMove(move) {
  if (!move) return false;
  if (move.mageClass) return move.mageClass === "mind";
  return move.id === "basic-spell" && player.mageClass === MageClass.MINDMAGE;
}

function combatSpellManaCost(move) {
  let cost;
  if (Number.isFinite(move?.manaCostPercent)) {
    cost = Math.ceil(player.mana * move.manaCostPercent);
  } else if (Number.isFinite(move?.manaCost)) {
    cost = move.manaCost;
  } else {
    cost = player.mageClass === MageClass.MINDMAGE ? 18 : 20;
  }
  if (player.mageClass === MageClass.MINDMAGE && isMindSpellMove(move)) {
    cost *= 0.75;
  }
  const armor = inventory.get(Armor);
  if (armor?.manaCostMultiplier) {
    cost *= armor.manaCostMultiplier;
  }
  const magic = inventory.get(Magic);
  if (magic?.spellCostMultiplier) {
    cost *= magic.spellCostMultiplier;
  }
  return Math.max(0, Math.ceil(cost));
}

function canUseCombatAction(slot) {
  if (
    !slot ||
    !slot.move ||
    !slot.action ||
    !combatActive ||
    !playerTurn ||
    enemyActionPending ||
    enemyApproach ||
    !activeCombatEnemy ||
    getCombatTargets().length === 0 ||
    playerMagicProjectile ||
    mindSpellAnimation ||
    fireBlastAnimation ||
    playerController.isAttacking
  ) {
    return false;
  }

  return slot.action === "attack" ||
    (slot.action === "spell" &&
      player.mana >= combatSpellManaCost(slot.move));
}

function combatTargetButtons(layout, targets) {
  const buttons = targets.map((enemy) => ({
    enemy,
    label: `${enemy.name} ${Math.ceil(enemy.health)}/${enemy.maxHealth}`
  }));
  buttons.push({ isBack: true, label: "Back" });

  return buttons.map((button, index) => {
    const column = index % 3;
    const row = Math.floor(index / 3);
    return {
      ...button,
      x: layout.x + layout.padding +
        column * (layout.slotWidth + layout.columnGap),
      y: layout.magicSlotsY + row * 49 * getUIScale(),
      width: layout.slotWidth,
      height: layout.slotHeight
    };
  });
}

function updateHoveredCombatTarget() {
  hoveredCombatTarget = null;
  if (!pendingCombatAction) return;

  const targets = getCombatTargets();
  const layout = combatMenuLayout(getUIScale());
  const hoveredButton = combatTargetButtons(layout, targets).find((button) =>
    button.enemy &&
    mouseX >= button.x &&
    mouseX <= button.x + button.width &&
    mouseY >= button.y &&
    mouseY <= button.y + button.height
  );
  hoveredCombatTarget = hoveredButton ? hoveredButton.enemy : null;
}

function combatPotionButtons(layout) {
  const gap = 6 * getUIScale();
  const buttonWidth = (layout.panelWidth - layout.padding * 2 - gap) / 2;
  const types = [
    { type: "health", label: `Health Potion x${player.healthPotion || 0}` },
    { type: "mana", label: `Mana Potion x${player.manaPotion || 0}` }
  ];

  return types
    .filter((potion) => player[`${potion.type}Potion`] > 0)
    .map((potion) => {
      const index = potion.type === "health" ? 0 : 1;
      const ready = playerTurn &&
        !enemyActionPending &&
        !enemyApproach &&
        !playerMagicProjectile &&
        !mindSpellAnimation &&
        !fireBlastAnimation &&
        !playerController.isAttacking &&
        (potion.type === "health"
          ? player.health < player.maxHealth
          : player.mana < player.maxMana);
      return {
        ...potion,
        ready,
        x: layout.x + layout.padding + index * (buttonWidth + gap),
        y: layout.potionButtonsY,
        width: buttonWidth,
        height: layout.potionButtonHeight
      };
    });
}

function drawCombatMenu() {
  const activeEnemies = getCombatTargets();
  if (activeEnemies.length === 0) return;

  const uiScale = getUIScale();
  const choosingTarget = Boolean(pendingCombatAction);
  const layout = combatMenuLayout(uiScale);
  const slots = combatMenuSlots(layout);
  const turnLabel = pendingCombatAction
    ? "Choose a target"
    : enemyApproach ? "Enemy approaches"
      : playerTurn ? "Your turn" : "Enemy turn";
  const enemySummary = activeEnemies.map((enemy) => {
    const effects = [];
    if (enemy.igniteTurns > 0) effects.push("Ignited");
    if (enemy.burnTurns > 0) effects.push(`Burn ${enemy.burnTurns}`);
    if (enemy.freezeTurns > 0) effects.push("Frozen");
    if (enemy.frostbiteActive) effects.push("Frostbite");
    if (enemy.brandActive) effects.push("Branded");
    if (enemy.markActive) effects.push("Marked");
    if (enemy.poisonTurns > 0) effects.push(`Poison ${enemy.poisonTurns}`);
    if (enemy.restTurns > 0) effects.push(`Resting ${enemy.restTurns}`);
    if (enemy.coldFrontTurns > 0) effects.push(`Weakened ${enemy.coldFrontTurns}`);
    if (enemy.psychicTurns > 0) effects.push(`Psychic ${enemy.psychicTurns}`);
    if (enemy.skipMoves > 0) {
      effects.push(`Mind lock ${enemy.skipMoves}`);
    } else if (enemy.skipNextTurn) {
      effects.push("Mind locked");
    }
    return `${enemy.name} ${Math.ceil(enemy.health)}/${enemy.maxHealth}` +
      (effects.length > 0 ? ` (${effects.join(", ")})` : "");
  }).join(" | ");
  const statusSummary = pendingCombatAction
    ? `Select an enemy for ${pendingCombatAction.name}.`
    : enemySummary + (player.frostWard ? " | Frost Ward ready" : "");

  push();
  rectMode(CORNER);
  strokeWeight(2 * uiScale);
  stroke(120, 96, 148);
  fill(22, 15, 28, 238);
  rect(layout.x, layout.y, layout.panelWidth, layout.panelHeight);
  noFill();
  stroke(167, 181, 202, 70);
  strokeWeight(uiScale);
  rect(
    layout.x + 3 * uiScale,
    layout.y + 3 * uiScale,
    layout.panelWidth - 6 * uiScale,
    layout.panelHeight - 6 * uiScale
  );

  noStroke();
  fill(255);
  textAlign(LEFT, TOP);
  textSize(10 * uiScale);
  text(turnLabel, layout.x + layout.padding, layout.y + 7 * uiScale);

  textAlign(LEFT, TOP);
  textSize(6.5 * uiScale);
  text(statusSummary, layout.x + layout.padding, layout.y + 21 * uiScale);

  let hoveredActionSlot = null;
  if (choosingTarget) {
    const buttons = combatTargetButtons(layout, activeEnemies);
    for (const button of buttons) {
      const hovered = mouseX >= button.x &&
        mouseX <= button.x + button.width &&
        mouseY >= button.y &&
        mouseY <= button.y + button.height;
      const selected = button.enemy === selectedCombatTarget;
      strokeWeight(uiScale);
      stroke(hovered || selected
        ? color(255, 226, 130)
        : color(120, 96, 148));
      fill(button.isBack ? color(27, 21, 34) : color(39, 29, 49));
      rect(button.x, button.y, button.width, button.height);
      noStroke();
      fill(255);
      textAlign(CENTER, CENTER);
      textSize(7 * uiScale);
      text(
        button.label,
        button.x + button.width / 2,
        button.y + button.height / 2
      );
    }
  } else {
    textSize(7.5 * uiScale);
    fill(167, 181, 202);
    text("SPELLS", layout.x + layout.padding, layout.y + 36 * uiScale);
    text("ATTACKS", layout.x + layout.padding, layout.y + 85 * uiScale);

    for (const slot of slots) {
      const known = slot.action !== null;
      const enabled = canUseCombatAction(slot);
      const hovered = mouseX >= slot.x &&
        mouseX <= slot.x + slot.width &&
        mouseY >= slot.y &&
        mouseY <= slot.y + slot.height;
      if (known && hovered) {
        hoveredActionSlot = slot;
      }
      strokeWeight(uiScale);
      stroke(known && enabled
        ? hovered ? color(255, 226, 130) : color(120, 96, 148)
        : color(86, 73, 99));
      fill(known && enabled ? color(39, 29, 49) : color(27, 21, 34));
      rect(slot.x, slot.y, slot.width, slot.height);

      noStroke();
      if (known) {
        const nameColor = getCombatMoveColor(slot.move, player.mageClass);
        if (enabled) {
          fill(nameColor[0], nameColor[1], nameColor[2]);
        } else {
          fill(nameColor[0] * 0.55, nameColor[1] * 0.55, nameColor[2] * 0.55);
        }
      } else {
        fill(135, 128, 145);
      }
      textAlign(CENTER, CENTER);
      textSize(8 * uiScale);
      text(
        slot.name,
        slot.x + slot.width / 2,
        slot.y + slot.height / 2
      );
    }

    for (const button of combatPotionButtons(layout)) {
      const hovered = mouseX >= button.x &&
        mouseX <= button.x + button.width &&
        mouseY >= button.y &&
        mouseY <= button.y + button.height;
      strokeWeight(uiScale);
      stroke(button.ready && hovered
        ? color(255, 226, 130)
        : button.ready ? color(120, 96, 148) : color(86, 73, 99));
      fill(button.ready ? color(39, 29, 49) : color(27, 21, 34));
      rect(button.x, button.y, button.width, button.height);
      noStroke();
      fill(button.ready ? color(255) : color(135, 128, 145));
      textAlign(CENTER, CENTER);
      textSize(7 * uiScale);
      text(button.label, button.x + button.width / 2, button.y + button.height / 2);
    }
  }

  pop();

  if (!choosingTarget && hoveredActionSlot) {
    drawCombatSlotTooltip(hoveredActionSlot, layout, uiScale);
  }
}

function combatSlotDetails(slot) {
  const move = slot.move;
  if (!move) return null;

  const cost = move.category === "spell"
    ? `${combatSpellManaCost(move)} Mana`
    : "None";

  if (move.category === "attack" || move.id !== "basic-spell") {
    const parts = combatMoveDamageParts(move);
    return {
      cost,
      damage: formatCombatMoveDamage(move),
      damageBase: parts.base,
      damageExtra: parts.extra,
      effect: move.effect
    };
  }

  if (player.mageClass === MageClass.FIREMAGE) {
    const damage = combatMoveDamage(move);
    return {
      cost,
      damage: String(damage),
      damageBase: damage,
      damageExtra: 0,
      effect: "Ignites for 20 after 1 turn. Igniting restores 10 mana."
    };
  }

  if (player.mageClass === MageClass.ICEMAGE) {
    return {
      cost,
      damage: "0",
      damageBase: 0,
      damageExtra: 0,
      effect: "Frost Ward blocks the next hit. Ice spells have a 20% chance to freeze."
    };
  }

  const damage = combatMoveDamage(move);
  return {
    cost,
    damage: String(damage),
    damageBase: damage,
    damageExtra: 0,
    effect: "Mind-locks the target for 2 turns."
  };
}

function combatMoveBaseDamage(move) {
  if (!move) return 0;
  if (move.category === "attack") {
    if (Number.isFinite(move.damage)) {
      return Math.max(0, Math.round(move.damage));
    }
    return Math.max(0, Math.round(
      (combatController.playerDamage + player.meleePower) *
      (move.damageMultiplier || 1)
    ));
  }
  if (move.category === "spell" && Number.isFinite(move.damage)) {
    let base = Math.max(0, Math.round(move.damage));
    if (
      base > 0 &&
      player.mageClass === MageClass.MINDMAGE &&
      isMindSpellMove(move)
    ) {
      base += 10;
    }
    return base;
  }
  return 0;
}

function combatMoveDamage(move, target = null) {
  if (!move) return 0;
  let damage = 0;
  const magic = inventory.get(Magic);
  const armor = inventory.get(Armor);
  const melee = inventory.get(Melee);

  if (move.category === "attack") {
    damage = combatMoveBaseDamage(move);
    if (damage > 0) {
      damage += typeof player.getAttackPower === "function"
        ? player.getAttackPower()
        : player.attackPower + player.meleePower;
      if (
        move.id === "perfected-strike" &&
        player.lastCombatMoveId === "perfected-strike"
      ) {
        damage += (player.perfectedStrikeStreak || 0) * 25;
      }
      if (
        melee?.frozenTargetBonusDamage &&
        target?.freezeTurns > 0
      ) {
        damage += melee.frozenTargetBonusDamage;
      }
    }
  } else if (move.category === "spell") {
    const spellPower = typeof player.getSpellPower === "function"
      ? player.getSpellPower()
      : player.spellPower + player.magicPower;
    const spellType = move.mageClass ||
      (move.id === "basic-spell" ? player.mageClass : null);

    if (move.id === "basic-spell") {
      if (player.mageClass === MageClass.FIREMAGE) {
        damage = spellPower;
      } else if (player.mageClass === MageClass.ICEMAGE) {
        damage = 0;
      } else {
        damage = Math.ceil(spellPower / 2);
      }
    } else {
      damage = combatMoveBaseDamage(move);
      if (damage > 0) {
        damage += spellPower;
        if (move.manaCostPercent) {
          damage += Math.ceil(player.mana * move.manaCostPercent);
        }
      }
    }

    if (damage > 0) {
      if (magic?.bonusDamageByType?.[spellType]) {
        damage += magic.bonusDamageByType[spellType];
      }
      if (armor?.bonusDamageByType?.[spellType]) {
        damage += armor.bonusDamageByType[spellType];
      }
      if (magic?.heavyWandBonus) {
        damage += magic.heavyWandBonus;
      }
      if (magic?.spellDamageMultiplier) {
        damage *= magic.spellDamageMultiplier;
      }
    }
  }

  damage *= 1 + (player.combatPowerBoost || 0);
  return Math.max(0, Math.round(damage));
}

function combatMoveDamageParts(move) {
  const base = combatMoveBaseDamage(move);
  const total = combatMoveDamage(move);
  if (base <= 0) {
    return { base: total, extra: 0 };
  }
  return {
    base,
    extra: Math.max(0, total - base)
  };
}

function formatCombatMoveDamage(move) {
  const parts = combatMoveDamageParts(move);
  return parts.extra > 0 ? `${parts.base} +${parts.extra}` : String(parts.base);
}

function drawCombatSlotTooltip(slot, layout, uiScale) {
  const details = combatSlotDetails(slot);
  if (!details) return;

  const tooltipWidth = Math.min(300 * uiScale, width - 16 * uiScale);
  const tooltipHeight = 76 * uiScale;
  const x = constrain(
    slot.x + slot.width / 2 - tooltipWidth / 2,
    4 * uiScale,
    width - tooltipWidth - 4 * uiScale
  );
  const y = Math.max(4 * uiScale, layout.y - tooltipHeight - 8 * uiScale);

  push();
  rectMode(CORNER);
  strokeWeight(2 * uiScale);
  stroke(120, 96, 148);
  fill(22, 15, 28, 245);
  rect(x, y, tooltipWidth, tooltipHeight);
  noFill();
  stroke(167, 181, 202, 70);
  strokeWeight(uiScale);
  rect(
    x + 3 * uiScale,
    y + 3 * uiScale,
    tooltipWidth - 6 * uiScale,
    tooltipHeight - 6 * uiScale
  );

  noStroke();
  textAlign(LEFT, TOP);
  textSize(6.5 * uiScale);
  const textX = x + 8 * uiScale;
  const lineHeight = 11 * uiScale;
  let lineY = y + 7 * uiScale;
  const nameColor = getCombatMoveColor(slot.move, player.mageClass);
  fill(nameColor[0], nameColor[1], nameColor[2]);
  text(slot.name, textX, lineY);
  lineY += lineHeight;
  fill(255);
  text(`Cost: ${details.cost}`, textX, lineY);
  lineY += lineHeight;
  const damageText = `Damage: ${details.damageBase}`;
  text(damageText, textX, lineY);
  if (details.damageExtra > 0) {
    fill(90, 240, 120);
    text(` +${details.damageExtra}`, textX + textWidth(damageText), lineY);
    fill(255);
  }
  lineY += lineHeight;
  if (details.effect) {
    text(
      `Effect: ${details.effect}`,
      textX,
      lineY,
      tooltipWidth - 16 * uiScale,
      tooltipHeight - (lineY - y) - 4 * uiScale
    );
  }
  pop();
}

function drawCombatHistory() {
  if (!combatActive || combatHistory.length === 0) return;

  const uiScale = getUIScale();
  const panelWidth = Math.min(280 * uiScale, width - 16 * uiScale);
  const panelHeight = 150 * uiScale;
  const x = 8 * uiScale;
  const y = 44 * uiScale;
  const padding = 8 * uiScale;

  push();
  rectMode(CORNER);
  strokeWeight(2 * uiScale);
  stroke(120, 96, 148);
  fill(22, 15, 28, 238);
  rect(x, y, panelWidth, panelHeight);
  noFill();
  stroke(167, 181, 202, 70);
  strokeWeight(uiScale);
  rect(
    x + 3 * uiScale,
    y + 3 * uiScale,
    panelWidth - 6 * uiScale,
    panelHeight - 6 * uiScale
  );

  noStroke();
  fill(255);
  textAlign(LEFT, TOP);
  textSize(8.5 * uiScale);
  text("COMBAT HISTORY", x + padding, y + 7 * uiScale);
  textSize(6.5 * uiScale);
  const availableTextWidth = panelWidth - padding * 2;
  const history = combatHistory.slice(-COMBAT_HISTORY_LIMIT);
  history.forEach((entry, index) => {
    let visibleEntry = entry;
    while (textWidth(visibleEntry) > availableTextWidth &&
      visibleEntry.length > 4) {
      visibleEntry = `${visibleEntry.slice(0, -4)}...`;
    }
    text(
      visibleEntry,
      x + padding,
      y + (22 + index * 15) * uiScale
    );
  });
  pop();
}



function drawResourceCounters(healthBarY, uiScale = getUIScale()) {
  const iconSize = 36 * uiScale;
  const rowY = healthBarY - iconSize - 6 * uiScale;
  const countGap = 4 * uiScale;
  const itemGap = 24 * uiScale;

  push();
  imageMode(CORNER);
  textAlign(LEFT, CENTER);
  textSize(14 * uiScale);
  stroke(0);
  strokeWeight(2 * uiScale);
  fill(255);

  const drawIconAndCount = (spriteX, spriteY, count, x, y) => {
    image(
      dungeonTileset,
      x,
      y,
      iconSize,
      iconSize,
      spriteX,
      spriteY,
      16,
      16
    );
    const countText = String(count);
    text(countText, x + iconSize + countGap, y + iconSize / 2);
    return x + iconSize + countGap + textWidth(countText);
  };
  const drawPotionPrompt = (label, x, y) => {
    const promptSize = 18 * uiScale;
    const promptY = y + (iconSize - promptSize) / 2;

    rectMode(CORNER);
    stroke(255);
    strokeWeight(uiScale);
    fill(22, 15, 28, 235);
    rect(x, promptY, promptSize, promptSize);
    noStroke();
    fill(255);
    textAlign(CENTER, CENTER);
    textSize(10 * uiScale);
    text(label, x + promptSize / 2, promptY + promptSize / 2);
    textAlign(LEFT, CENTER);
    textSize(14 * uiScale);
    stroke(0);
    strokeWeight(2 * uiScale);
    fill(255);
    return x + promptSize;
  };

  let x = 13 * uiScale;
  x = drawIconAndCount(96, 128, player.gold || 0, x, rowY) + itemGap;
  x = drawIconAndCount(128, 128, player.keys || 0, x, rowY) + itemGap;
  x = drawIconAndCount(128, 144, player.healthPotion || 0, x, rowY);
  if (!combatActive && (player.healthPotion || 0) > 0) {
    x = drawPotionPrompt("H", x + 4 * uiScale, rowY) + itemGap;
  } else {
    x += itemGap;
  }
  x = drawIconAndCount(112, 128, player.manaPotion || 0, x, rowY);
  if (!combatActive && (player.manaPotion || 0) > 0) {
    drawPotionPrompt("M", x + 4 * uiScale, rowY);
  }

  pop();
}

function readPlayerStatSnapshot() {
  return {
    health: player.health || 0,
    mana: player.mana || 0,
    gold: player.gold || 0,
    keys: player.keys || 0,
    healthPotions: player.healthPotion || 0,
    manaPotions: player.manaPotion || 0
  };
}

function updateStatChangePopups() {
  const currentStats = readPlayerStatSnapshot();
  const now = millis();
  if (statChangeSnapshot) {
    const iconByStat = {
      gold: { spriteX: 96, spriteY: 128 },
      keys: { spriteX: 128, spriteY: 128 },
      healthPotions: { spriteX: 128, spriteY: 144 },
      manaPotions: { spriteX: 112, spriteY: 128 }
    };
    const changes = Object.keys(currentStats)
      .map((stat) => ({
        stat,
        amount: Math.round(currentStats[stat] - statChangeSnapshot[stat]),
        icon: iconByStat[stat] || null
      }))
      .filter((change) => change.amount !== 0);
    if (changes.length > 0) {
      statChangePopups.push({ createdAt: now, changes });
    }
  }
  statChangeSnapshot = currentStats;
  statChangePopups = statChangePopups.filter((popup) =>
    now - popup.createdAt < STAT_CHANGE_POPUP_DURATION
  );
}



function updateEnemies() {
  if (!combatActive) return;

  activeCombatEnemies = activeCombatEnemies.filter((enemy) => enemy.isAlive);
  if (activeCombatEnemies.length === 0) {
    addCombatHistory("Combat ended: all enemies defeated.");
    combatActive = false;
    playerTurn = false;
    pendingCombatAction = null;
    enemyActionPending = false;
    activeCombatEnemy = null;
    activeCombatEnemies = [];
    enemyApproach = null;
    resetPlayerCombatBuffs();
    return;
  }

  if (!activeCombatEnemy?.isAlive) {
    activeCombatEnemy = activeCombatEnemies[0];
    selectedCombatTarget = null;
    enemyApproach = null;
  }
}

function updateEnemyApproach() {
  if (!enemyApproach) {
    enemyApproach = null;
    return;
  }

  let allArrived = true;
  let madeProgress = false;
  for (const target of enemyApproach.targets) {
    const enemy = target.enemy;
    if (!enemy.isAlive) continue;

    const distance = Math.hypot(
      target.x - enemy.xpos,
      target.y - enemy.ypos
    );
    if (distance <= 3) continue;

    allArrived = false;
    const previousX = enemy.xpos;
    const previousY = enemy.ypos;
    const originalSpeed = enemy.speed;
    enemy.speed = 2.2;
    moveEnemyTowardFormationTarget(
      enemy,
      target,
      activeCombatEnemies
    );
    enemy.speed = originalSpeed;
    madeProgress = madeProgress ||
      Math.hypot(enemy.xpos - previousX, enemy.ypos - previousY) > 0.1;
  }

  if (allArrived) {
    enemyApproach = null;
    startPlayerTurn();
    return;
  }

  enemyApproach.stalledFrames = madeProgress
    ? 0
    : enemyApproach.stalledFrames + 1;
  if (
    enemyApproach.stalledFrames < 12 &&
    millis() - enemyApproach.startedAt < 4000
  ) {
    return;
  }

  enemyApproach = null;
  startPlayerTurn();
}

function executeDelayedSpell() {
  const delayed = player?.delayedSpell;
  if (!delayed) return false;
  player.delayedSpell = null;

  const { target, move, baseDamage } = delayed;
  if (!target || !target.isAlive) {
    addCombatHistory(`${move.name} fizzles.`);
    return false;
  }

  const wasIgnited = (target.igniteTurns || 0) > 0;
  addCombatHistory(`${move.name} resolves after the enemy turn.`);
  resolveCombatSpellImpact(target, move, { baseDamage, wasIgnited });
  return true;
}

function finishEnemyTurn() {
  enemyActionPending = false;
  enemyTurnQueue = [];
  activeEnemyTurn = null;
  enemyTurnPhase = "";

  if (player.health <= 0) {
    addCombatHistory("You were defeated.");
    playerTurn = false;
    pendingCombatAction = null;
    return;
  }

  if (player.delayedSpell) {
    executeDelayedSpell();
    if (player.health <= 0) {
      addCombatHistory("You were defeated.");
      playerTurn = false;
      pendingCombatAction = null;
      return;
    }
  }

  activeCombatEnemies = getCombatTargets();
  if (activeCombatEnemies.length === 0) {
    addCombatHistory("Combat ended: all enemies defeated.");
    combatActive = false;
    playerTurn = false;
    pendingCombatAction = null;
    activeCombatEnemy = null;
    activeCombatEnemies = [];
    enemyApproach = null;
    resetPlayerCombatBuffs();
  } else {
    if (!activeCombatEnemy?.isAlive) {
      activeCombatEnemy = activeCombatEnemies[0];
      selectedCombatTarget = null;
    }
    startPlayerTurn();
  }
}

function usePotion(type) {
  if (type === "health") {
    if (player.healthPotion <= 0 || player.health >= player.maxHealth) {
      return false;
    }

    const previousHealth = player.health;
    const armor = inventory.get(Armor);
    const potionMultiplier = armor?.potionEffectMultiplier || 1;
    player.heal(player.maxHealth * 0.2 * potionMultiplier);
    player.healthPotion -= 1;
    if (gameStats) gameStats.potionsUsed += 1;
    window.sfxPotion.play();
    if (combatActive) {
      addCombatHistory(
        `Health potion restores ${Math.round(player.health - previousHealth)} HP.`
      );
    }
    return true;
  }

  if (type === "mana") {
    if (player.manaPotion <= 0 || player.mana >= player.maxMana) {
      return false;
    }

    const previousMana = player.mana;
    const armor = inventory.get(Armor);
    const potionMultiplier = armor?.potionEffectMultiplier || 1;
    if (typeof player.restoreMana === "function") {
      player.restoreMana(player.maxMana / 2 * potionMultiplier);
    } else {
      player.mana = Math.min(
        player.maxMana,
        player.mana + player.maxMana / 2 * potionMultiplier
      );
    }
    window.sfxPotion.play();
    player.manaPotion -= 1;
    if (gameStats) gameStats.potionsUsed += 1;
    if (combatActive) {
      addCombatHistory(
        `Mana potion restores ${Math.round(player.mana - previousMana)} MP.`
      );
    }
    return true;
  }

  return false;
}

function resolveCombatSpellImpact(target, move, options = {}) {
  const baseDamage = options.baseDamage ?? combatMoveDamage(move, target);
  const wasIgnited = options.wasIgnited ??
    (target ? (target.igniteTurns || 0) > 0 : false);
  const spellType = move.mageClass ||
    (move.id === "basic-spell" ? player.mageClass : null);
  const isFireSpell = spellType === "fire";
  const isIceSpell = spellType === "ice";

  let spellDamage = baseDamage;
  if (move.id === "cold-snap" && lastPlayerActionDealtDamage === false) {
    spellDamage += 40;
  }
  if (move.id === "avalanche") {
    spellDamage += Math.max(0, combatTurnCount - 3) * 10;
  }
  if (move.id === "icebreaker" && target?.freezeTurns > 0) {
    spellDamage += 30;
  }
  if (move.id === "winters-grasp") {
    spellDamage += 30 * countEnemyDebuffs(target);
  }
  if (move.id === "fire-blast" && wasIgnited) {
    spellDamage += 30;
  }

  if (move.id === "singe") {
    if (wasIgnited) {
      target.burnTurns = 4;
      target.burnDamage = 35;
      addCombatHistory(`${target.name} is ablaze for 4 turns.`);
    } else {
      target.burnTurns = 3;
      target.burnDamage = 25;
      addCombatHistory(`${target.name} is burning for 3 turns.`);
    }
  } else if (move.id === "cold-front") {
    target.coldFrontTurns = Math.max(target.coldFrontTurns || 0, 4);
    addCombatHistory(`${target.name} is weakened for 4 turns.`);
  } else if (move.id === "frostbite") {
    target.frostbiteActive = true;
    addCombatHistory(`${target.name} is frostbitten.`);
  } else if (move.id === "psychic-attack") {
    target.psychicTurns = Math.max(target.psychicTurns || 0, 3);
    addCombatHistory(`${target.name} is psychically exposed for 3 turns.`);
  } else if (move.id === "burn-incense") {
    player.combatPowerBoost = 0.25;
    addCombatHistory("Burn Incense raises attack and spell power by 25%.");
    if (wasIgnited) {
      player.heal(5);
      restorePlayerMana(20, "Burn Incense");
      addCombatHistory("Burn Incense heals 5 HP.");
    }
  }

  let dealtDirectDamage = 0;
  if (spellDamage > 0 && target) {
    const result = resolveEnemyDamage(target, spellDamage, { move });
    dealtDirectDamage = result.dealt;
    addCombatHistory(
      `${move.name}: ${target.name} takes ${result.dealt} damage` +
      `${result.crit ? " (Critical!)" : ""}.`
    );
    if (!target.isAlive) addCombatHistory(`${target.name} is defeated.`);

    if (move.id === "self-immolate" && !wasIgnited) {
      player.health = Math.max(0, player.health - 10);
      if (typeof millis === "function") player.hurtStartTime = millis();
      addCombatHistory("Self Immolate deals 10 damage to you.");
    }

    if (
      move.id === "incinerate" &&
      wasIgnited &&
      target.isAlive &&
      target.health / target.maxHealth < 0.2
    ) {
      resolveEnemyDamage(target, target.health, {
        canCrit: false,
        move
      });
      addCombatHistory(`${target.name} is incinerated.`);
      if (!target.isAlive) addCombatHistory(`${target.name} is defeated.`);
    }

    if (target.isAlive) triggerMarkIfActive(target);
    if (target.isAlive) triggerBrandIfActive(target);
  }

  if (target?.isAlive && move.id === "brand") {
    target.brandActive = true;
    target.brandDamage = 50;
    target.brandIgnites = wasIgnited;
    addCombatHistory(`${target.name} is branded.`);
  }

  if (isFireSpell && target?.isAlive) {
    handleFireSpellIgnite(target, move, wasIgnited);
  }
  if (isIceSpell && target) {
    tryIceSpellFreeze(target);
  }

  lastPlayerActionDealtDamage = dealtDirectDamage > 0;
  return dealtDirectDamage;
}

function castCombatSpell(
  target = getSelectedCombatTarget(),
  move = pendingCombatAction
) {
  if (!move || move.category !== "spell") return false;
  const requiresTarget = move.requiresTarget !== false;
  if (requiresTarget && !target) return false;

  const manaCost = combatSpellManaCost(move);
  if (player.mana < manaCost) return false;

  const wasIgnited = target ? (target.igniteTurns || 0) > 0 : false;
  const baseDamage = combatMoveDamage(move, target);
  recordPlayerCombatMove(move);
  player.mana -= manaCost;

  if (move.id === "focus-energy") {
    player.focusCrit = true;
    addCombatHistory("Focus Energy: your next attack or spell is a guaranteed crit.");
    lastPlayerActionDealtDamage = false;
    return true;
  }

  if (move.id === "ice-shield") {
    player.iceShield = true;
    addCombatHistory("Ice Shield will block the next hit.");
    lastPlayerActionDealtDamage = false;
    return true;
  }

  const magic = inventory.get(Magic);
  if (magic?.heavyWand && move.id !== "basic-spell" && baseDamage > 0) {
    player.delayedSpell = {
      target,
      move: { ...move },
      baseDamage,
      wasIgnited
    };
    playerTurn = false;
    addCombatHistory(`${move.name} is delayed by Heavy Wand.`);
    return true;
  }

  if (move.id === "basic-spell" && player.mageClass === MageClass.MINDMAGE) {
    const dx = target.xpos - player.xpos;
    const dy = target.ypos - player.ypos;
    const distance = Math.hypot(dx, dy) || 1;

    playerController.facing =
      Math.abs(dx) > Math.abs(dy)
        ? dx < 0 ? "left" : "right"
        : dy < 0 ? "up" : "down";

    playerController.attack(level);
    playerTurn = false;

    mindSpellAnimation = {
      phase: "projectile",
      x: player.xpos + (dx / distance) * 24,
      y: player.ypos + (dy / distance) * 24,
      vx: dx / distance,
      vy: dy / distance,
      speed: 9,
      target,
      move,
      damage: baseDamage,
      duration: 520
    };
    addCombatHistory(`Mind spell targets ${target.name}.`);
    return true;
  }

  if (move.id === "basic-spell" && player.mageClass === MageClass.ICEMAGE) {
    player.frostWard = true;
    addCombatHistory("Spell: Frost Ward protects against the next hit.");
    tryIceSpellFreeze(target);
    lastPlayerActionDealtDamage = false;
    return true;
  }

  resolveCombatSpellImpact(target, move, { baseDamage, wasIgnited });
  return true;
}

  function castFireBlast() {
    if (
      player.mageClass !== MageClass.FIREMAGE ||
      fireBlastAnimation ||
      playerMagicProjectile
    ) {
      return false;
    }
    const roomEnemies = getCombatTargets();
    const target = getSelectedCombatTarget();
    if (!target) return false;

    const dx = target.xpos - player.xpos;
    const dy = target.ypos - player.ypos;

    const manaCost = 35;
    if (player.mana < manaCost) {
      console.log("Not enough mana for Fire Blast.");
      return false;
    }

    player.mana -= manaCost;
    playerTurn = false;

    playerController.facing =
      Math.abs(dx) > Math.abs(dy)
        ? dx < 0 ? "left" : "right"
        : dy < 0 ? "up" : "down";

    playerController.attack(level);

    const distance = Math.hypot(dx, dy);
    const directionX = dx / distance;
    const directionY = dy / distance;

    fireBlastAnimation = {
      phase: "projectile",
      x: player.xpos + directionX * 24,
      y: player.ypos + directionY * 24,
      vx: directionX,
      vy: directionY,
      speed: 9,
      target: target,
      roomEnemies,
      duration: 600,
      splashRadius: 110,
      damage: typeof player.getSpellPower === "function"
        ? player.getSpellPower()
        : player.spellPower + player.magicPower
    };

    return true;
  }

  function updateFireBlastAnimation() {
    if (!fireBlastAnimation) return;

    const animation = fireBlastAnimation;

    if (animation.phase === "projectile") {
      const dx = animation.target.xpos - animation.x;
      const dy = animation.target.ypos - animation.y;
      const distance = Math.hypot(dx, dy);

      if (
        !animation.target.isAlive ||
        distance <= animation.speed + animation.target.radius
      ) {
        animation.x = animation.target.xpos;
        animation.y = animation.target.ypos;
        animation.phase = "ring";
        animation.startedAt = millis();
        return;
      }

      animation.vx = dx / distance;
      animation.vy = dy / distance;
      animation.x += animation.vx * animation.speed;
      animation.y += animation.vy * animation.speed;
      return;
    }

    const progress = (millis() - animation.startedAt) / animation.duration;
    if (progress < 1) return;

    if (animation.target.isAlive) {
      animation.target.takeDamage(animation.damage * 2);
    }

    for (const enemy of animation.roomEnemies) {
      if (!enemy.isAlive || enemy === animation.target) continue;

      const distance = Math.hypot(
        enemy.xpos - animation.x,
        enemy.ypos - animation.y
      );

      if (distance <= animation.splashRadius) {
        enemy.takeDamage(animation.damage);
      }
    }

    fireBlastAnimation = null;
    beginEnemyTurn();
  }

  function beginEnemyTurn() {
    const activeEnemies = getCombatTargets();

    if (activeEnemies.length === 0) {
      finishEnemyTurn();
      return;
    }

    for (const enemy of activeEnemies) {
      if (!enemy.isAlive) continue;

      if (enemy.burnTurns > 0) {
        const burnDamage = enemy.burnDamage || Math.ceil(player.spellPower / 3);
        const result = resolveEnemyDamage(enemy, burnDamage, { canCrit: false });
        enemy.burnTurns -= 1;
        addCombatHistory(`Burn hits ${enemy.name} for ${result.dealt} damage.`);
        if (!enemy.isAlive) addCombatHistory(`${enemy.name} is defeated.`);
      }
      if (!enemy.isAlive) continue;

      if (enemy.igniteTurns > 0) {
        enemy.igniteTurns -= 1;
        if (enemy.igniteTurns === 0) {
          const result = resolveEnemyDamage(enemy, 20, { canCrit: false });
          addCombatHistory(`Ignite hits ${enemy.name} for ${result.dealt} damage.`);
          if (!enemy.isAlive) addCombatHistory(`${enemy.name} is defeated.`);
        }
      }
      if (!enemy.isAlive) continue;

      if (enemy.poisonTurns > 0) {
        const result = resolveEnemyDamage(
          enemy,
          enemy.poisonDamage || 10,
          { canCrit: false }
        );
        enemy.poisonTurns -= 1;
        if (enemy.poisonTurns <= 0) enemy.poisonDamage = 0;
        addCombatHistory(`Poison hits ${enemy.name} for ${result.dealt} damage.`);
        if (!enemy.isAlive) addCombatHistory(`${enemy.name} is defeated.`);
      }
      if (!enemy.isAlive) continue;

      if (enemy.frostbiteActive) {
        const result = resolveEnemyDamage(enemy, 15, { canCrit: false });
        addCombatHistory(`Frostbite hits ${enemy.name} for ${result.dealt} damage.`);
        if (!enemy.isAlive) addCombatHistory(`${enemy.name} is defeated.`);
      }
    }

    if (activeEnemies.every((enemy) => !enemy.isAlive)) {
      finishEnemyTurn();
      return;
    }

    addCombatHistory("Enemy turn begins.");
    playerTurn = false;
    enemyActionPending = true;
    enemyTurnQueue = activeEnemies.filter((enemy) => enemy.isAlive);
    activeEnemyTurn = null;
    enemyTurnPhase = "";
  }


function moveEnemyForCombatTurn(enemy, targetX, targetY) {
  const previousX = enemy.xpos;
  const previousY = enemy.ypos;
  const originalSpeed = enemy.speed;

  enemy.speed = 2.2;
  try {
    enemy.move(targetX - enemy.xpos, targetY - enemy.ypos, level, [
      player,
      ...enemies.filter((other) => other !== enemy && other.isAlive)
    ]);
  } finally {
    enemy.speed = originalSpeed;
  }

  const movedDistance = Math.hypot(
    enemy.xpos - previousX,
    enemy.ypos - previousY
  );
  enemy.turnMoveFrames += 1;
  enemy.turnStalledFrames = movedDistance < 0.1
    ? enemy.turnStalledFrames + 1
    : 0;
  return movedDistance;
}

function finishActiveEnemyAttack() {
  if (activeEnemyTurn) {
    activeEnemyTurn.xpos = activeEnemyTurn.turnReturnX;
    activeEnemyTurn.ypos = activeEnemyTurn.turnReturnY;
  }
  activeEnemyTurn = null;
  enemyTurnPhase = "";
}

function updateEnemyTurnAnimation() {
  if (!enemyActionPending) return;

  const now = millis();

  if (enemyTurnPhase === "attack") {
    if (now < activeEnemyTurn.attackAnimationUntil) return;

    activeEnemyTurn.turnMoveFrames = 0;
    activeEnemyTurn.turnStalledFrames = 0;
    enemyTurnPhase = "return";
  }

  if (enemyTurnPhase === "return") {
    const enemy = activeEnemyTurn;
    const distance = Math.hypot(
      enemy.turnReturnX - enemy.xpos,
      enemy.turnReturnY - enemy.ypos
    );
    if (
      distance <= 2 ||
      enemy.turnMoveFrames >= 90 ||
      enemy.turnStalledFrames >= 12
    ) {
      finishActiveEnemyAttack();
    } else {
      moveEnemyForCombatTurn(
        enemy,
        enemy.turnReturnX,
        enemy.turnReturnY
      );
      if (
        enemy.turnMoveFrames >= 90 ||
        enemy.turnStalledFrames >= 12 ||
        Math.hypot(
          enemy.turnReturnX - enemy.xpos,
          enemy.turnReturnY - enemy.ypos
        ) <= 2
      ) {
        finishActiveEnemyAttack();
      } else {
        return;
      }
    }
  }

  while (!activeEnemyTurn && enemyTurnQueue.length > 0) {
    const enemy = enemyTurnQueue.shift();
    if (!enemy.isAlive) continue;

    if (enemy.freezeTurns > 0) {
      enemy.freezeTurns -= 1;
      addCombatHistory(`${enemy.name} is frozen and misses a turn.`);
      advanceEnemyTurnDebuffs(enemy);
      continue;
    }

    if (enemy.skipMoves > 0) {
      enemy.skipMoves -= 1;
      addCombatHistory(`${enemy.name} misses a turn.`);
      advanceEnemyTurnDebuffs(enemy);
      continue;
    }

    if (enemy.skipNextTurn) {
      enemy.skipNextTurn = false;
      addCombatHistory(`${enemy.name} misses a turn.`);
      advanceEnemyTurnDebuffs(enemy);
      continue;
    }

    if (enemy.enemyClass === EnemiesClass.DRAGON && enemy.restTurns > 0) {
      enemy.restTurns -= 1;
      addCombatHistory(`${enemy.name} rests for a turn.`);
      advanceEnemyTurnDebuffs(enemy);
      continue;
    }

    activeEnemyTurn = enemy;
    enemy.turnReturnX = enemy.xpos;
    enemy.turnReturnY = enemy.ypos;
    enemy.turnMoveFrames = 0;
    enemy.turnStalledFrames = 0;
    enemyTurnPhase = "approach";
  }

  if (!activeEnemyTurn) {
    finishEnemyTurn();
    return;
  }

  const enemy = activeEnemyTurn;
  const dx = player.xpos - enemy.xpos;
  const dy = player.ypos - enemy.ypos;
  const distance = Math.hypot(dx, dy);
  const contactDistance = player.radius + enemy.radius + 3;

  if (
    distance <= contactDistance ||
    enemy.turnMoveFrames >= 90 ||
    enemy.turnStalledFrames >= 12
  ) {
    enemy.attackDirection = Math.atan2(dy, dx);
    const isDragon = enemy.enemyClass === EnemiesClass.DRAGON;
    let dragonAttackType = "physical";
    if (isDragon) {
      dragonAttackType = enemy.nextAttackType || "physical";
      if (dragonAttackType === "magic") {
        enemy.restTurns = 1;
        enemy.nextAttackType = "physical";
      } else {
        enemy.nextAttackType = "magic";
      }
    }
    enemy.attackType = dragonAttackType;
    const baseAttack = isDragon
      ? (dragonAttackType === "magic"
        ? enemy.spellPower
        : enemy.attackPower + enemy.meleePower)
      : enemy.attackPower + enemy.meleePower;
    let attackDamage = Math.max(
      1,
      Math.round(baseAttack * getEnemyDamageDealtMultiplier(enemy))
    );
    const criticalHit = Math.random() * 100 < (enemy.critChance || 0);
    if (criticalHit) {
      attackDamage = Math.max(1, Math.round(attackDamage * 2));
    }
    const previousHealth = player.health;
    const warded = player.frostWard;
    const sourceType = isDragon
      ? (dragonAttackType === "magic" ? "spell" : "attack")
      : (enemy.spellPower > 0 ? "spell" : "attack");
    const attackName = isDragon
      ? `${enemy.name}'s ${dragonAttackType} attack`
      : `${enemy.name}'s attack`;
    if (player.iceShield && !warded) {
      player.iceShield = false;
      player.takeDamage(ICE_SHIELD_SELF_DAMAGE, { sourceType, attacker: enemy });
      if (typeof millis === "function") player.hurtStartTime = millis();
      addCombatHistory(
        `${attackName} breaks Ice Shield for ` +
        `${ICE_SHIELD_SELF_DAMAGE} damage.`
      );
      const result = resolveEnemyDamage(enemy, 30, { canCrit: false });
      addCombatHistory(`Ice Shield deals ${result.dealt} damage to ${enemy.name}.`);
      if (!enemy.isAlive) addCombatHistory(`${enemy.name} is defeated.`);
    } else {
      const counterActive = !warded && player.counterStance && attackDamage > 0;
      if (counterActive) player.counterStance = false;
      const finalAttackDamage = counterActive
        ? Math.max(1, Math.round(attackDamage * 0.5))
        : attackDamage;
      enemy.attack(player, finalAttackDamage, {
        sourceType,
        attacker: enemy
      });
      if (warded) {
        addCombatHistory(`${attackName} is blocked by Frost Ward.`);
      } else if (counterActive) {
        addCombatHistory(
          `${attackName} hits for ${Math.round(previousHealth - player.health)} damage ` +
          `(${criticalHit ? "Critical, reduced by Counter" : "Counter reduced it"}).`
        );
        const result = resolveEnemyDamage(enemy, 40, { canCrit: false });
        addCombatHistory(`Counter deals ${result.dealt} damage to ${enemy.name}.`);
        if (!enemy.isAlive) addCombatHistory(`${enemy.name} is defeated.`);
      } else {
        addCombatHistory(
          `${attackName} hits for ${Math.round(previousHealth - player.health)} damage` +
          `${criticalHit ? " (Critical!)" : ""}.`
        );
      }
    }
    const damageTaken = Math.max(0, Math.round(previousHealth - player.health));
    if (damageTaken > 0 && gameStats) {
      gameStats.damageTaken += damageTaken;
    }
    if (!warded) {
      handleArmorOnHitEffects(enemy, sourceType);
    }
    advanceEnemyTurnDebuffs(enemy);
    enemy.attackAnimationUntil = now + 260;
    enemyTurnPhase = "attack";
    return;
  }

  moveEnemyForCombatTurn(enemy, player.xpos, player.ypos);
}

function updatePlayerMagicProjectile() {
  const projectile = playerMagicProjectile;
  if (!projectile) return;

  if (!projectile.target.isAlive) {
    playerMagicProjectile = null;
    beginEnemyTurn();
    return;
  }

  const dx = projectile.target.xpos - projectile.x;
  const dy = projectile.target.ypos - projectile.y;
  const distance = Math.hypot(dx, dy);

  if (distance === 0) {
    projectile.target.takeDamage(projectile.damage);
    playerMagicProjectile = null;
    beginEnemyTurn();
    return;
  }

  const nextX = projectile.x + (dx / distance) * projectile.speed;
  const nextY = projectile.y + (dy / distance) * projectile.speed;

  const hitBarrel = level.walls.find((object) =>
    object instanceof Barrel &&
    !object.broken &&
    object.collidesWithCircle(nextX, nextY, 4)
  );

  if (hitBarrel) {
    hitBarrel.breakBarrel();
    playerMagicProjectile = null;
    beginEnemyTurn();
    return;
  }

  if (
    Math.hypot(projectile.target.xpos - nextX, projectile.target.ypos - nextY) <=
    projectile.speed + projectile.target.radius
  ) {
    projectile.target.takeDamage(projectile.damage);
    playerMagicProjectile = null;
    beginEnemyTurn();
    return;
  }

  projectile.x = nextX;
  projectile.y = nextY;
  projectile.vx = dx / distance;
  projectile.vy = dy / distance;
}


function updateMindSpellAnimation() {
  const animation = mindSpellAnimation;
  if (!animation) return;

  if (animation.phase === "projectile") {
    if (!animation.target.isAlive) {
      mindSpellAnimation = null;
      beginEnemyTurn();
      return;
    }

    const dx = animation.target.xpos - animation.x;
    const dy = animation.target.ypos - animation.y;
    const distance = Math.hypot(dx, dy);

    if (distance <= animation.speed + animation.target.radius) {
      animation.x = animation.target.xpos;
      animation.y = animation.target.ypos;
      animation.phase = "impact";
      animation.startedAt = millis();
      return;
    }

    animation.vx = dx / distance;
    animation.vy = dy / distance;
    animation.x += animation.vx * animation.speed;
    animation.y += animation.vy * animation.speed;
    return;
  }

  if (millis() - animation.startedAt < animation.duration) return;

  if (animation.target.isAlive) {
    const result = resolveEnemyDamage(animation.target, animation.damage, {
      move: animation.move
    });
    animation.target.skipMoves = Math.max(animation.target.skipMoves || 0, 2);
    addCombatHistory(
      `Mind spell hits ${animation.target.name} for ${result.dealt} damage` +
      `${result.crit ? " (Critical!)" : ""}.`
    );
    addCombatHistory(`${animation.target.name} is mind-locked.`);
    if (!animation.target.isAlive) {
      addCombatHistory(`${animation.target.name} is defeated.`);
    } else {
      triggerMarkIfActive(animation.target);
      if (animation.target.isAlive) triggerBrandIfActive(animation.target);
    }
    lastPlayerActionDealtDamage = result.dealt > 0;
  } else {
    lastPlayerActionDealtDamage = false;
  }

  mindSpellAnimation = null;
  beginEnemyTurn();
}

function activateCombatMenuSlot(slot) {
  if (!canUseCombatAction(slot)) return false;

  if (slot.move.requiresTarget === false) {
    const actionUsed = castCombatSpell(null, slot.move);
    if (!actionUsed) return false;
    pendingCombatAction = null;
    selectedCombatTarget = null;
    if (!mindSpellAnimation && !fireBlastAnimation) beginEnemyTurn();
    return true;
  }

  pendingCombatAction = slot.move;
  selectedCombatTarget = null;
  return true;
}

function confirmCombatTarget() {
  if (
    !pendingCombatAction ||
    !combatActive ||
    !playerTurn ||
    enemyActionPending ||
    enemyApproach ||
    !activeCombatEnemy
  ) {
    return false;
  }

  const target = getSelectedCombatTarget();
  if (!target) return false;

  if (pendingCombatAction.category === "spell") {
    const actionUsed = castCombatSpell(target, pendingCombatAction);
    if (!actionUsed) return false;
    pendingCombatAction = null;
    selectedCombatTarget = null;
    if (!mindSpellAnimation) beginEnemyTurn();
    return true;
  }

  if (
    pendingCombatAction.category !== "attack" ||
    playerMagicProjectile ||
    mindSpellAnimation ||
    fireBlastAnimation ||
    playerController.isAttacking
  ) {
    return false;
  }

  const move = pendingCombatAction;
  playerController.facing =
    Math.abs(target.xpos - player.xpos) > Math.abs(target.ypos - player.ypos)
      ? target.xpos < player.xpos ? "left" : "right"
      : target.ypos < player.ypos ? "up" : "down";
  playerController.attack(level);

  pendingCombatAction = null;
  selectedCombatTarget = null;
  playerTurn = false;

  if (move.id === "charge-strike") {
    player.chargedAttack = { move: { ...move }, target };
    recordPlayerCombatMove(move);
    addCombatHistory(`Charge Strike: ${target.name} will be hit next turn.`);
    lastPlayerActionDealtDamage = false;
    beginEnemyTurn();
    return true;
  }

  if (move.id === "counter") {
    player.counterStance = true;
    recordPlayerCombatMove(move);
    addCombatHistory("Counter: next hit reduced by 50%.");
    lastPlayerActionDealtDamage = false;
    beginEnemyTurn();
    return true;
  }

  const damage = combatMoveDamage(move, target);
  const result = resolveEnemyDamage(target, damage, { move });
  recordPlayerCombatMove(move);
  addCombatHistory(
    `${move.name}: ${target.name} takes ${result.dealt} damage` +
    `${result.crit ? " (Critical!)" : ""}.`
  );
  if (move.id === "siphon-strike") {
    restorePlayerMana(25, "Siphon Strike");
  }
  if (target.isAlive) {
    applyWeaponOnHitEffects(target, move);
  }
  if (target.isAlive) {
    if (move.id === "mark") {
      target.markActive = true;
      target.markDamage = 30;
      addCombatHistory(`${target.name} is marked.`);
    }
    if (move.skipMoves) {
      target.skipMoves = Math.max(target.skipMoves || 0, move.skipMoves);
      addCombatHistory(`${target.name} is staggered.`);
    }
    if (target.isAlive) triggerBrandIfActive(target);
  } else {
    addCombatHistory(`${target.name} is defeated.`);
  }
  lastPlayerActionDealtDamage = result.dealt > 0;
  beginEnemyTurn();
  return true;
}

function mousePressed() {
  if (gameState !== "game" || !combatActive) return true;

  const targets = getCombatTargets();
  const layout = combatMenuLayout(getUIScale());
  if (pendingCombatAction) {
    const clickedButton = combatTargetButtons(layout, targets).find((button) =>
      mouseX >= button.x &&
      mouseX <= button.x + button.width &&
      mouseY >= button.y &&
      mouseY <= button.y + button.height
    );
    if (clickedButton) {
      if (clickedButton.isBack) {
        pendingCombatAction = null;
        selectedCombatTarget = null;
      } else {
        selectedCombatTarget = clickedButton.enemy;
        confirmCombatTarget();
      }
    }
    return false;
  }

  const clickedSlot = combatMenuSlots(layout).find((slot) =>
    mouseX >= slot.x &&
    mouseX <= slot.x + slot.width &&
    mouseY >= slot.y &&
    mouseY <= slot.y + slot.height
  );
  if (clickedSlot) {
    activateCombatMenuSlot(clickedSlot);
    return false;
  }

  const clickedPotion = combatPotionButtons(layout).find((button) =>
    mouseX >= button.x &&
    mouseX <= button.x + button.width &&
    mouseY >= button.y &&
    mouseY <= button.y + button.height
  );
  if (clickedPotion && clickedPotion.ready && usePotion(clickedPotion.type)) {
    beginEnemyTurn();
  }
  return false;
}

function keyPressed(event) {
  if (gameState !== "game") return true;
  if (combatActive) return false;

  const pressedKey = (event ? event.key : key).toLowerCase();
  if (event && event.repeat) return false;

  if (pressedKey === " ") {
    playerController.attack(level);
    return false;
  }

  if (pressedKey === "h") {
    usePotion("health");
    return false;
  } else if (pressedKey === "m") {
    usePotion("mana");
    return false;
  }

  return true;
}
