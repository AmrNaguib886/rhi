

document.addEventListener('DOMContentLoaded', () => {
  // Example: Log a message when the page is fully loaded
  console.log('Rumor has it: RHI loaded successfully.');
  
  // Future functionality: dynamically load articles from data/rumors.json
  const openDrawer = document.getElementById('openDrawer');
  const closeDrawer = document.getElementById('closeDrawer');
  const rightDrawer = document.getElementById('rightDrawer');

  openDrawer.addEventListener('click', () => {
    rightDrawer.style.right = '0';
    rightDrawer.setAttribute('aria-hidden', 'false'); // Drawer is visible now
  });

  closeDrawer.addEventListener('click', () => {
    rightDrawer.style.right = '-250px';
    rightDrawer.setAttribute('aria-hidden', 'true'); // Drawer is hidden now
  });


});
