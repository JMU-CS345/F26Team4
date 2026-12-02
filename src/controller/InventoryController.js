function inventoryButton() {
    let inventoryOpen = createButton("INVENTORY");
    inventoryOpen.size(width / 16, height / 20);
    inventoryOpen.position(0, inventoryOpen.height * 2);
    inventoryOpen.style("background-color", color(210, 247, 232));
    inventoryOpen.style("font-family", "Georgia")
    inventoryOpen.style('border-radius', '8px'); 
    inventoryOpen.style('cursor', 'pointer');

    inventoryOpen.mousePressed(() => {
        
    });
}

