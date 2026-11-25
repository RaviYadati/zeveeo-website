
// GET STARTED BUTTON

function showMessage() {
    document.getElementById("contact").scrollIntoView({
        behavior: "smooth"
    });
}


// CONTACT FORM

const contactForm = document.getElementById("contactForm");

contactForm.addEventListener("submit", function(event) {

    event.preventDefault();

    const name = document.getElementById("name").value.trim();
    const email = document.getElementById("email").value.trim();
    const phone = document.getElementById("phone").value.trim();
    const message = document.getElementById("message").value.trim();

    const status = document.getElementById("formStatus");

    if (!name || !email || !phone || !message) {

        status.textContent = "Please fill in all fields.";
        status.style.color = "red";

        return;
    }

    status.textContent =
        "Thank you, " + name + "! Your enquiry was validated successfully.";

    status.style.color = "green";

    contactForm.reset();

});
