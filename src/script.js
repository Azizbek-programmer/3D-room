/*
		Designed by: Jarlan Perez
		Original image: https://www.artstation.com/artwork/VdBllN

*/


const h = document.querySelector("#h");
const b = document.body;

let isDragging = false;
let startX, startY;
let currentRotZ = 45;
let currentRotX = 75;

let rotZ = 45;
let rotX = 75;

b.addEventListener("pointerdown", (e) => {
    isDragging = true;
    startX = e.pageX;
    startY = e.pageY;
    currentRotZ = rotZ;
    currentRotX = rotX;
    b.style.cursor = "grabbing";
});

b.addEventListener("pointerup", () => {
    isDragging = false;
    b.style.cursor = "grab";
});

b.addEventListener("pointerleave", () => {
    isDragging = false;
    b.style.cursor = "grab";
});

b.addEventListener("pointermove", (e) => {
    if (!isDragging) return;
    
    let deltaX = e.pageX - startX;
    let deltaY = e.pageY - startY;
    
    rotZ = currentRotZ - (deltaX * 0.5);
    rotX = currentRotX + (deltaY * 0.5);
    
    // Optional: clamp rotX to avoid flipping upside down
    if (rotX < 0) rotX = 0;
    if (rotX > 180) rotX = 180;

    h.style.transform = `
        perspective(90vw)
        rotateX(${rotX}deg)
        rotateZ(${rotZ}deg)
        translateZ(-9vw)
    `;
});

// Set initial style
h.style.transform = `
    perspective(90vw)
    rotateX(${rotX}deg)
    rotateZ(${rotZ}deg)
    translateZ(-9vw)
`;
b.style.cursor = "grab";
