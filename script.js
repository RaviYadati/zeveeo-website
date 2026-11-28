
// GET STARTED BUTTON
function showMessage() {
    document.getElementById("contact").scrollIntoView({
        behavior: "smooth"
    });
}

// CONTACT FORM
const contactForm = document.getElementById("contactForm");

contactForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const name = document.getElementById("name").value.trim();
    const email = document.getElementById("email").value.trim();
    const phone = document.getElementById("phone").value.trim();
    const message = document.getElementById("message").value.trim();

    const status = document.getElementById("formStatus");

    // Validate empty fields
    if (!name || !email || !phone || !message) {
        status.textContent = "Please fill in all fields.";
        status.style.color = "red";
        return;
    }

    // Show submission progress
    status.textContent = "Submitting your enquiry...";
    status.style.color = "blue";

    try {
        const response = await fetch(
            "http://localhost:3000/api/enquiries",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    name,
                    email,
                    phone,
                    message
                })
            }
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || "Unable to submit enquiry");
        }

        // Show success only after database confirmation
        status.textContent =
            "Thank you, " + name +
            "! Your enquiry has been saved successfully. Reference ID: " +
            result.enquiryId;

        status.style.color = "green";

        contactForm.reset();

    } catch (error) {
        console.error("Enquiry submission error:", error);

        status.textContent =
            "Unable to submit your enquiry. Please try again.";

        status.style.color = "red";
    }
});
