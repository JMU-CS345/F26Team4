//let dead = false;

function drawDeathScreen() {
    background(220);
    fill(0, 0, 0);
    textSize(50);
    text("You Died!", width / 2, 100);
    textSize(30);
    text("Time Elapsed: " + secs, width / 5, 200);
    text("Enemies Killed: " + enemiesKilled, width / 5, 250);
    

    OptionsButton.hide();


}

function captureTime() {
    let elapsed = millis() - startTime; // ms since start
    let seconds = floor(elapsed / 1000);
    return seconds;
}