/* =====================================================================
   CS UNISEX SALON & TATTOOS STUDIO - Front-end JavaScript

   Handles:
     1. Mobile navigation menu
     2. Smooth scrolling + active nav link highlighting
     3. Subtle entrance animations (IntersectionObserver)
     4. "Book" buttons on service cards (pre-select the service)
     5. Appointment request form: validation + Fetch API submission
     6. Back-to-top button and footer year
   ===================================================================== */

// Tell the CSS that JavaScript is active, so reveal animations can run.
document.documentElement.classList.add("js-enabled");

document.addEventListener("DOMContentLoaded", () => {
    const header = document.getElementById("site-header");
    const navToggle = document.getElementById("nav-toggle");
    const navLinks = document.querySelectorAll(".nav-link");
    const backToTop = document.getElementById("back-to-top");
    const form = document.getElementById("appointment-form");
    const submitButton = document.getElementById("submit-button");
    const formMessage = document.getElementById("form-message");
    const serviceSelect = document.getElementById("service");
    const dateInput = document.getElementById("preferred_date");

    /* -------------------- 1. MOBILE NAVIGATION -------------------- */
    function closeMenu() {
        header.classList.remove("menu-open");
        navToggle.setAttribute("aria-expanded", "false");
        navToggle.setAttribute("aria-label", "Open navigation menu");
    }

    navToggle.addEventListener("click", () => {
        const isOpen = header.classList.toggle("menu-open");
        navToggle.setAttribute("aria-expanded", String(isOpen));
        navToggle.setAttribute("aria-label", isOpen ? "Close navigation menu" : "Open navigation menu");
    });

    // Close the menu when clicking a link, outside the header, or pressing Escape
    navLinks.forEach((link) => link.addEventListener("click", closeMenu));

    document.addEventListener("click", (event) => {
        if (header.classList.contains("menu-open") && !header.contains(event.target)) {
            closeMenu();
        }
    });

    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && header.classList.contains("menu-open")) {
            closeMenu();
            navToggle.focus();
        }
    });

    window.addEventListener("resize", () => {
        if (window.innerWidth > 860 && header.classList.contains("menu-open")) {
            closeMenu();
        }
    });

    /* -------------------- 2. SCROLL EFFECTS & SMOOTH SCROLL -------------------- */
    function updateScrollUI() {
        const scrollY = window.scrollY || window.pageYOffset;
        header.classList.toggle("scrolled", scrollY > 40);
        backToTop.classList.toggle("visible", scrollY > 420);
    }

    window.addEventListener("scroll", updateScrollUI, { passive: true });
    updateScrollUI();

    backToTop.addEventListener("click", () => {
        window.scrollTo({ top: 0, behavior: "smooth" });
    });

    // Smooth scrolling for every in-page link, accounting for the fixed header
    document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
        anchor.addEventListener("click", (event) => {
            const targetId = anchor.getAttribute("href");
            // Skip empty links and placeholder links that are not meant to navigate
            if (!targetId || targetId === "#" || anchor.hasAttribute("data-placeholder")) {
                return;
            }
            const target = document.querySelector(targetId);
            if (!target) return;

            event.preventDefault();
            const headerOffset = header.offsetHeight;
            const top = target.getBoundingClientRect().top + window.scrollY - headerOffset;
            window.scrollTo({ top: Math.max(top, 0), behavior: "smooth" });
            closeMenu();

            // Keep the URL hash without triggering a sudden jump
            if (history.replaceState) {
                history.replaceState(null, "", targetId);
            }
        });
    });

    // Highlight the current section in the navigation bar
    const sections = document.querySelectorAll("main section[id]");
    if ("IntersectionObserver" in window) {
        const navObserver = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (!entry.isIntersecting) return;
                    navLinks.forEach((link) => {
                        link.classList.toggle("active", link.getAttribute("href") === "#" + entry.target.id);
                    });
                });
            },
            { rootMargin: "-40% 0px -50% 0px", threshold: 0 }
        );
        sections.forEach((section) => navObserver.observe(section));
    }

    /* -------------------- 3. ENTRANCE ANIMATIONS -------------------- */
    const revealElements = document.querySelectorAll(".reveal");
    if ("IntersectionObserver" in window) {
        const revealObserver = new IntersectionObserver(
            (entries, observer) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add("is-visible");
                        observer.unobserve(entry.target);
                    }
                });
            },
            { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
        );
        revealElements.forEach((element) => revealObserver.observe(element));
    } else {
        revealElements.forEach((element) => element.classList.add("is-visible"));
    }

    /* -------------------- 4. SERVICE CARD "BOOK" BUTTONS -------------------- */
    document.querySelectorAll(".service-book").forEach((button) => {
        button.addEventListener("click", () => {
            const chosenService = button.dataset.service;
            if (serviceSelect && chosenService) {
                serviceSelect.value = chosenService;
                clearFieldError("service");
            }
            const booking = document.getElementById("booking");
            const top = booking.getBoundingClientRect().top + window.scrollY - header.offsetHeight;
            window.scrollTo({ top, behavior: "smooth" });
            // Focus the first input after scrolling so the user can start typing
            setTimeout(() => document.getElementById("customer_name").focus({ preventScroll: true }), 600);
        });
    });

    /* -------------------- 5. APPOINTMENT FORM -------------------- */
    const todayISO = () => {
        // Local date (not UTC) avoids an off-by-one error near midnight
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, "0");
        const day = String(now.getDate()).padStart(2, "0");
        return `${year}-${month}-${day}`;
    };

    // Prevent selecting past dates in the date picker
    if (dateInput) {
        dateInput.min = todayISO();
    }

    const PHONE_REGEX = /^[+\d][\d\s()\-]{7,19}$/;
    const EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
    let isSubmitting = false; // Guards against duplicate submissions while processing

    function setFieldError(fieldName, message) {
        const errorElement = form.querySelector(`[data-error-for="${fieldName}"]`);
        const input = form.elements[fieldName];
        if (errorElement) errorElement.textContent = message || "";
        if (input && input.closest(".form-group")) {
            input.closest(".form-group").classList.toggle("has-error", Boolean(message));
        }
    }

    function clearFieldError(fieldName) {
        setFieldError(fieldName, "");
    }

    function showFormMessage(type, text) {
        formMessage.className = `form-message show ${type}`;
        formMessage.textContent = text;
    }

    function validateForm(values) {
        const errors = {};

        if (!values.customer_name) {
            errors.customer_name = "Please enter your name.";
        } else if (values.customer_name.length < 2 || values.customer_name.length > 100) {
            errors.customer_name = "Please enter a name between 2 and 100 characters.";
        }

        const digitCount = (values.phone.match(/\d/g) || []).length;
        if (!values.phone) {
            errors.phone = "Please enter your phone number.";
        } else if (!PHONE_REGEX.test(values.phone) || digitCount < 8 || digitCount > 15) {
            errors.phone = "Please enter a valid phone number (8-15 digits).";
        }

        if (!values.email) {
            errors.email = "Please enter your email address.";
        } else if (values.email.length > 254 || !EMAIL_REGEX.test(values.email)) {
            errors.email = "Please enter a valid email address.";
        }

        if (!values.service) {
            errors.service = "Please select a service.";
        }

        if (!values.preferred_date) {
            errors.preferred_date = "Please choose a preferred date.";
        } else if (values.preferred_date < todayISO()) {
            errors.preferred_date = "Past dates cannot be selected.";
        }

        if (!values.preferred_time) {
            errors.preferred_time = "Please choose a preferred time.";
        }

        if (values.message.length > 1000) {
            errors.message = "Please keep your message under 1000 characters.";
        }

        return errors;
    }

    // Clear a field's error as soon as the visitor starts correcting it
    form.querySelectorAll("input, select, textarea").forEach((input) => {
        input.addEventListener("input", () => clearFieldError(input.name));
        input.addEventListener("change", () => clearFieldError(input.name));
    });

    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (isSubmitting) return; // Prevent duplicate submissions while processing

        const values = {
            customer_name: form.elements.customer_name.value.trim(),
            phone: form.elements.phone.value.trim(),
            email: form.elements.email.value.trim(),
            service: form.elements.service.value,
            preferred_date: form.elements.preferred_date.value,
            preferred_time: form.elements.preferred_time.value,
            message: form.elements.message.value.trim()
        };

        // Reset previous messages and errors
        Object.keys(values).forEach(clearFieldError);
        formMessage.className = "form-message";
        formMessage.textContent = "";

        const errors = validateForm(values);
        const fieldNames = Object.keys(errors);
        if (fieldNames.length > 0) {
            fieldNames.forEach((name) => setFieldError(name, errors[name]));
            showFormMessage("error", "Please fix the highlighted fields and try again.");
            form.elements[fieldNames[0]].focus();
            return;
        }

        // Send the request to the Flask backend
        isSubmitting = true;
        submitButton.disabled = true;
        submitButton.classList.add("loading");
        submitButton.querySelector(".button-label").textContent = "Sending Request...";
        showFormMessage("info", "Sending your appointment request...");

        try {
            const response = await fetch("/api/appointments", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(values)
            });
            const result = await response.json();

            if (response.ok && result.success) {
                showFormMessage("success", result.message);
                form.reset();
                if (dateInput) dateInput.min = todayISO();
            } else {
                if (result.errors) {
                    Object.entries(result.errors).forEach(([name, message]) => setFieldError(name, message));
                }
                showFormMessage("error", result.message || "Something went wrong. Please try again.");
            }
        } catch (error) {
            showFormMessage(
                "error",
                "Unable to reach the server. Please check your connection and try again."
            );
        } finally {
            isSubmitting = false;
            submitButton.disabled = false;
            submitButton.classList.remove("loading");
            submitButton.querySelector(".button-label").textContent = "Send Appointment Request";
        }
    });

    /* -------------------- 6. FOOTER YEAR -------------------- */
    const yearElement = document.getElementById("current-year");
    if (yearElement) yearElement.textContent = new Date().getFullYear();
});
