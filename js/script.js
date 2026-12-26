/**
 * script.js
 * Basic functionality for the Jusoor Landing Page
 */

// Role-Based Page Protection
const currentUserForProtection = JSON.parse(
    localStorage.getItem('currentUser') || 'null'
);

const currentPath = window.location.pathname;

const isOrgPage = currentPath.includes('/org/');
const isVolunteerPage = currentPath.includes('/volnteer/');

const isAuthPage =
    currentPath.includes('login.html') ||
    currentPath.includes('signup.html');

if (!isAuthPage) {
    if (!currentUserForProtection) {
        if (isOrgPage || isVolunteerPage) {
            window.location.href = '/jusoor-walaa-frontend-updates/volnteer/login.html';
        }
    } else if (
        isOrgPage &&
        currentUserForProtection.role !== 'organization'
    ) {
        window.location.href = '/jusoor-walaa-frontend-updates/volnteer/dashboard.html';
    } else if (
        isVolunteerPage &&
        currentUserForProtection.role !== 'volunteer'
    ) {
        window.location.href = '/jusoor-walaa-frontend-updates/org/org-dashboard.html';
    }
}

document.addEventListener('DOMContentLoaded', () => {
    // 1. Mobile Menu Toggle
    const mobileMenuBtn = document.getElementById('mobile-menu-btn');
    const navLinks = document.querySelector('.nav-links');
    const navButtons = document.querySelector('.nav-buttons');

    if (mobileMenuBtn) {
        mobileMenuBtn.addEventListener('click', () => {
            navLinks.classList.toggle('active');
            // If we wanted to also show buttons on mobile menu:
            // navButtons.classList.toggle('active'); 
        });
    }

    // 2. Smooth Scrolling for Anchor Links
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();

            const targetId = this.getAttribute('href');
            if (targetId === '#') return;

            const targetElement = document.querySelector(targetId);

            if (targetElement) {
                // Close mobile menu if open
                if (navLinks.classList.contains('active')) {
                    navLinks.classList.remove('active');
                }

                // Scroll to element with an offset for the sticky header
                const headerOffset = 80;
                const elementPosition = targetElement.getBoundingClientRect().top;
                const offsetPosition = elementPosition + window.pageYOffset - headerOffset;

                window.scrollTo({
                    top: offsetPosition,
                    behavior: 'smooth'
                });
            }
        });
    });

    // 3. Navbar background shadow on scroll
    const navbar = document.getElementById('navbar');

    if (navbar) {
        window.addEventListener('scroll', () => {
            if (window.scrollY > 10) {
                navbar.style.boxShadow = '0 4px 6px -1px rgba(0, 0, 0, 0.1)';
            } else {
                navbar.style.boxShadow = '0 1px 3px rgba(0,0,0,0.12)';
            }
        });
    }

    // 4. Signup Role Selector Logic
    const roleCards = document.querySelectorAll('.role-card');
    if (roleCards.length > 0) {
        roleCards.forEach(card => {
            card.addEventListener('click', function () {
                // Remove active class from all cards
                roleCards.forEach(c => c.classList.remove('active'));

                // Add active class to clicked card
                this.classList.add('active');

                // Ensure radio button inside is checked
                const radio = this.querySelector('input[type="radio"]');
                if (radio) {
                    radio.checked = true;
                }
            });
        });
    }


    // 5. Dynamic Details Page Populator

    if (window.location.pathname.includes('details.html')) {

        (async function () {
            const urlParams = new URLSearchParams(window.location.search);
            const id = urlParams.get('id');

            const opportunityIdInput = document.getElementById('opportunityId');

            if (!id) {
                alert('Opportunity ID not found.');
                return;
            }

            if (opportunityIdInput) {
                opportunityIdInput.value = id;
            }

            try {
                const response = await fetch(
                    `https://bissanwalid.pythonanywhere.com/api/opportunities/${id}/`
                );

                if (!response.ok) {
                    throw new Error('Could not load opportunity details.');
                }

                const data = await response.json();

                // Load Opportunity Image
                const bannerImage = document.getElementById('opportunityBanner');

                if (bannerImage && data.image) {
                    bannerImage.src = data.image.startsWith('http')
                        ? data.image
                        : `https://bissanwalid.pythonanywhere.com${data.image}`;

                    bannerImage.alt = data.title || 'Opportunity Image';
                }

                // Load Related Opportunities
                try {
                    const relatedResponse = await fetch(
                        'https://bissanwalid.pythonanywhere.com/api/opportunities/'
                    );

                    if (!relatedResponse.ok) {
                        throw new Error('Could not load related opportunities.');
                    }

                    const relatedData = await relatedResponse.json();
                    const opportunities = relatedData.results || relatedData;

                    const relatedContainer = document.getElementById('relatedOpportunities');

                    if (relatedContainer) {
                        relatedContainer.innerHTML = '';

                        const currentCategoryId = data.category?.id;
                        const currentCategoryName = data.category?.name;

                        const related = opportunities.filter(opportunity =>
                            String(opportunity.id) !== String(id) &&
                            (
                                (currentCategoryId &&
                                    String(opportunity.category?.id) === String(currentCategoryId)) ||
                                (currentCategoryName &&
                                    opportunity.category?.name === currentCategoryName)
                            )
                        );

                        if (related.length === 0) {
                            relatedContainer.textContent = 'No related opportunities available.';
                        } else {
                            related.forEach(opportunity => {
                                const card = document.createElement('div');
                                card.className = 'related-card mt-3';

                                const tag = document.createElement('span');
                                tag.className = 'tag tag-green mb-1 d-inline-block';
                                tag.style.cssText = 'font-size: 0.65rem; padding: 2px 8px';
                                tag.textContent = opportunity.category?.name || 'General';

                                const title = document.createElement('h6');
                                title.className = 'mb-1';
                                title.textContent = opportunity.title;

                                const date = document.createElement('p');
                                date.className = 'text-xs text-muted mb-0';

                                const dateIcon = document.createElement('i');
                                dateIcon.className = 'far fa-calendar-alt';

                                date.appendChild(dateIcon);
                                date.appendChild(
                                    document.createTextNode(
                                        ' ' + (opportunity.start_date || 'Date not specified')
                                    )
                                );

                                card.appendChild(tag);
                                card.appendChild(title);
                                card.appendChild(date);

                                card.style.cursor = 'pointer';
                                card.addEventListener('click', () => {
                                    window.location.href = `details.html?id=${opportunity.id}`;
                                });

                                relatedContainer.appendChild(card);
                            });
                        }
                    }
                } catch (error) {
                    console.error('Related opportunities error:', error);
                    const relatedContainer = document.getElementById('relatedOpportunities');

                    if (relatedContainer) {
                        relatedContainer.textContent = 'Could not load related opportunities.';
                    }
                }

                // Opportunity Title
                const title = document.querySelector('.details-page h2');
                if (title) title.textContent = data.title;

                // Category
                const category = document.querySelector('.details-page .tag');
                if (category) {
                    category.textContent = data.category?.name || 'General';
                }

                // Organization
                const company = document.querySelector(
                    '.details-page .text-muted i.fa-building'
                );

                const organizationName = data.organization?.org_name || 'Unknown Organization';

                if (company) {
                    company.parentElement.innerHTML =
                        `<i class="far fa-building mr-2"></i> ${organizationName}`;
                }

                // Opportunity Image
                const imageContainer = document.querySelector('.banner-img-container');
                const image = imageContainer?.querySelector('img');

                if (imageContainer && image) {
                    if (data.image) {
                        image.src = data.image.startsWith('http')
                            ? data.image
                            : `https://bissanwalid.pythonanywhere.com${data.image}`;

                        imageContainer.style.display = 'block';
                    } else {
                        imageContainer.style.display = 'none';
                    }
                }

                // Opportunity Description
                const description = document.getElementById('opportunityDescription');

                if (description) {
                    description.textContent = data.description || 'No description available.';
                }

                // Date Formatting
                function formatDate(date) {
                    if (!date) return 'Not specified';

                    return new Date(date + 'T00:00:00').toLocaleDateString(
                        'en-US',
                        {
                            year: 'numeric',
                            month: 'long',
                            day: 'numeric'
                        }
                    );
                }

                // Application Deadline
                const deadline = document.getElementById('applicationDeadline');

                if (deadline) {
                    deadline.textContent = formatDate(data.deadline);
                }

                // Opportunity Information
                const metaValues = document.querySelectorAll('.meta-value');

                if (metaValues.length >= 4) {
                    metaValues[0].textContent = formatDate(data.start_date);
                    metaValues[1].textContent = 'Not specified';
                    metaValues[2].textContent = data.location || 'Not specified';
                    metaValues[3].textContent = `${data.hours || 0} hours`;
                }
                // Volunteer Progress
                const applicationsCount = Number(data.applications_count) || 0;
                const capacity = Number(data.capacity) || 0;

                const progressText = document.getElementById('volunteerProgressText');
                const progressFill = document.getElementById('volunteerProgressBar');

                if (progressText) {
                    progressText.textContent = `${applicationsCount}/${capacity} volunteers`;
                }

                if (progressFill) {
                    const percentage = capacity > 0
                        ? Math.min((applicationsCount / capacity) * 100, 100)
                        : 0;

                    progressFill.style.width = `${percentage}%`;
                }

                // Opportunity Description
                const contentBoxes = document.querySelectorAll(
                    '.main-content > .content-box'
                );

                const aboutBox = contentBoxes[1];

                if (aboutBox) {
                    const paragraphs = aboutBox.querySelectorAll('p');

                    if (paragraphs.length > 0) {
                        paragraphs[0].textContent =
                            data.description || 'No description available.';
                    }

                    if (paragraphs.length > 1) {
                        paragraphs[1].style.display = 'none';
                    }

                    aboutBox.querySelectorAll(
                        '.font-weight-medium, .clean-list'
                    ).forEach(element => {
                        element.style.display = 'none';
                    });
                }

                // Hide Information Not Available From API
                if (contentBoxes[2]) {
                    contentBoxes[2].style.display = 'none';
                }

                if (contentBoxes[3]) {
                    contentBoxes[3].style.display = 'none';
                }

                // Organization Information
                const organizationBox = contentBoxes[4];

                if (organizationBox) {
                    const organization = data.organization || {};

                    const established = organizationBox.querySelectorAll('p')[1];

                    if (established) {
                        established.style.display = 'none';
                    }

                    const heading = organizationBox.querySelector('h5');

                    if (heading) {
                        heading.textContent = organization.org_name || 'Unknown Organization';
                    }

                    const description = organizationBox.querySelector('p');

                    if (description) {
                        description.textContent =
                            organization.description || 'No description available.';
                        description.style.display = '';
                    }

                    const contactInfo = organizationBox.querySelector('.border-top');

                    if (contactInfo) {
                        contactInfo.innerHTML = '';

                        function addContact(iconClass, value, link = null) {
                            if (!value) return;

                            const item = document.createElement('div');
                            item.className = 'contact-item';

                            const icon = document.createElement('i');
                            icon.className = iconClass + ' text-green';
                            item.appendChild(icon);

                            if (link) {
                                const anchor = document.createElement('a');
                                anchor.href = link;
                                anchor.textContent = value;
                                anchor.target = '_blank';
                                anchor.rel = 'noopener noreferrer';
                                item.appendChild(anchor);
                            } else {
                                item.appendChild(document.createTextNode(' ' + value));
                            }

                            contactInfo.appendChild(item);
                        }

                        addContact('far fa-envelope', organization.email,
                            organization.email ? `mailto:${organization.email}` : null);

                        addContact('fas fa-phone-alt', organization.phone,
                            organization.phone ? `tel:${organization.phone}` : null);

                        addContact('fas fa-globe', organization.website, organization.website);

                        addContact('fas fa-map-marker-alt', organization.address);

                        addContact('fab fa-facebook', 'Facebook', organization.facebook);

                        addContact('fab fa-instagram', 'Instagram', organization.instagram);

                        contactInfo.style.display = '';
                    }
                }


            } catch (error) {
                console.error('Opportunity details error:', error);
                alert('Could not load opportunity details.');
            }
        })();
    }

    // Apply Message Based on Login Status
    if (window.location.pathname.includes('details.html')) {
        const currentUser = JSON.parse(localStorage.getItem('currentUser') || 'null');
        const applyMessage = document.getElementById('applyMessage');

        if (applyMessage && currentUser && currentUser.role === 'volunteer') {
            applyMessage.style.display = 'none';
        }
    }

    // Share and Bookmark Buttons
    if (window.location.pathname.includes('details.html')) {

        const params = new URLSearchParams(window.location.search);
        const opportunityId = params.get('id');

        const bookmarkButton = document.getElementById('bookmarkButton');
        const shareButton = document.getElementById('shareButton');
        const shareOpportunityBtn = document.getElementById('shareOpportunityBtn');

        // Bookmark
        if (bookmarkButton && opportunityId) {

            let savedOpportunities = JSON.parse(
                localStorage.getItem('savedOpportunities') || '[]'
            );

            const isSaved = savedOpportunities.includes(opportunityId);
            const bookmarkIcon = bookmarkButton.querySelector('i');

            if (isSaved && bookmarkIcon) {
                bookmarkIcon.classList.remove('far');
                bookmarkIcon.classList.add('fas');
            }

            bookmarkButton.addEventListener('click', function () {

                let saved = JSON.parse(
                    localStorage.getItem('savedOpportunities') || '[]'
                );

                const icon = bookmarkButton.querySelector('i');

                if (saved.includes(opportunityId)) {
                    saved = saved.filter(id => id !== opportunityId);
                    icon.classList.remove('fas');
                    icon.classList.add('far');
                    bookmarkButton.setAttribute('aria-label', 'Save opportunity');
                    alert('Opportunity removed from saved items.');
                } else {
                    saved.push(opportunityId);
                    icon.classList.remove('far');
                    icon.classList.add('fas');
                    bookmarkButton.setAttribute('aria-label', 'Remove saved opportunity');
                    alert('Opportunity saved successfully!');
                }

                localStorage.setItem('savedOpportunities', JSON.stringify(saved));
            });
        }

        // Share
        if (shareButton) {
            shareButton.addEventListener('click', async function () {

                const shareData = {
                    title: document.querySelector('.details-page h2')?.textContent.trim()
                        || 'Jusoor Opportunity',
                    text: 'Check out this opportunity on Jusoor!',
                    url: window.location.href
                };

                try {
                    if (navigator.share) {
                        await navigator.share(shareData);
                    } else {
                        await navigator.clipboard.writeText(shareData.url);
                        alert('Opportunity link copied successfully!');
                    }
                } catch (error) {
                    if (error.name === 'AbortError') return;

                    try {
                        await navigator.clipboard.writeText(shareData.url);
                        alert('Opportunity link copied successfully!');
                    } catch {
                        alert('Could not share or copy the opportunity link.');
                    }
                }
            });
        }

        // Bottom Share Button
        if (shareOpportunityBtn && shareButton) {
            shareOpportunityBtn.addEventListener('click', function () {
                shareButton.click();
            });
        }
    }


    // 6. Opportunity Filtering Logic

    if (document.querySelector('.opportunities-page')) {

        const filterGroups = document.querySelectorAll('.filter-group');

        const categoryCheckboxes = filterGroups[0]?.querySelectorAll('input[type="checkbox"]') || [];
        const locationCheckboxes = filterGroups[1]?.querySelectorAll('input[type="checkbox"]') || [];
        const timeCheckboxes = filterGroups[2]?.querySelectorAll('input[type="checkbox"]') || [];

        const clearBtn = document.querySelector('.clear-filters');

        window.getFilteredOpportunities = function (opportunities) {

            const selectedCategories = Array.from(categoryCheckboxes)
                .filter(cb => cb.checked)
                .map(cb => cb.parentElement.textContent.trim().toLowerCase());

            const selectedLocations = Array.from(locationCheckboxes)
                .filter(cb => cb.checked)
                .map(cb => cb.parentElement.textContent.trim().toLowerCase());

            const selectedTimes = Array.from(timeCheckboxes)
                .filter(cb => cb.checked)
                .map(cb => cb.parentElement.textContent.trim());

            const searchText = (window.opportunitySearchQuery || '').trim().toLowerCase();

            return opportunities.filter(opportunity => {

                let category = opportunity.category?.name?.toLowerCase() || '';
                const location = (opportunity.location || '').toLowerCase();
                const hours = Number(opportunity.hours) || 0;

                category = category.replace('educcation', 'education');

                const categoryMatch =
                    selectedCategories.length === 0 ||
                    selectedCategories.some(selected =>
                        selected.replace('educcation', 'education') === category
                    );

                const locationMatch =
                    selectedLocations.length === 0 ||
                    selectedLocations.some(selected => {
                        if (selected === 'gaza city') {
                            return location.includes('gaza');
                        }

                        return location.includes(selected);
                    });

                const timeMatch =
                    selectedTimes.length === 0 ||
                    selectedTimes.some(time => {
                        if (time === '1-3 hours') return hours >= 1 && hours <= 3;
                        if (time === '4-6 hours') return hours >= 4 && hours <= 6;
                        if (time === '7+ hours') return hours >= 7;
                        return false;
                    });

                const searchableText = [
                    opportunity.title,
                    opportunity.organization?.org_name,
                    opportunity.category?.name,
                    opportunity.location
                ].join(' ').toLowerCase();

                const searchMatch = searchableText.includes(searchText);

                return categoryMatch && locationMatch && timeMatch && searchMatch;
            });
        };

        document.querySelectorAll('.filters-sidebar input[type="checkbox"]')
            .forEach(cb => {
                cb.addEventListener('change', () => {
                    if (typeof window.renderOpportunities === 'function') {
                        window.renderOpportunities(true);
                    }
                });
            });

        if (clearBtn) {
            clearBtn.removeAttribute('onclick');

            clearBtn.addEventListener('click', () => {

                document.querySelectorAll('.filters-sidebar input[type="checkbox"]')
                    .forEach(cb => cb.checked = false);

                if (typeof window.renderOpportunities === 'function') {
                    window.renderOpportunities(true);
                }
            });
        }
    }

    // 7. Applications Filtering Logic
    const appFilterTabs = document.querySelectorAll('.app-filter-tab');
    if (appFilterTabs.length > 0) {
        const appCards = document.querySelectorAll('.app-full-card');

        appFilterTabs.forEach(tab => {
            tab.addEventListener('click', (e) => {
                e.preventDefault();

                // Update active tab styling
                appFilterTabs.forEach(t => t.classList.remove('active'));
                tab.classList.add('active');

                const filterValue = tab.getAttribute('data-filter');

                // Filter the cards
                appCards.forEach(card => {
                    if (filterValue === 'all') {
                        card.style.display = '';
                    } else {
                        const badge = card.querySelector('.badge');
                        if (badge && badge.textContent.trim().toLowerCase() === filterValue) {
                            card.style.display = '';
                        } else {
                            card.style.display = 'none';
                        }
                    }
                });
            });
        });
    }

    // 8. Notifications Filtering Logic
    const notifTabs = document.querySelectorAll('.notif-tab');
    if (notifTabs.length > 0) {
        const notifCards = document.querySelectorAll('.notification-card');

        notifTabs.forEach(tab => {
            tab.addEventListener('click', (e) => {
                e.preventDefault();

                notifTabs.forEach(t => t.classList.remove('active'));
                tab.classList.add('active');

                const filterValue = tab.getAttribute('data-filter');

                notifCards.forEach(card => {
                    if (filterValue === 'all') {
                        card.style.display = 'flex';
                    } else {
                        if (card.getAttribute('data-status') === filterValue) {
                            card.style.display = 'flex';
                        } else {
                            card.style.display = 'none';
                        }
                    }
                });
            });
        });

        function updateTabCounts() {
            const allCount = document.querySelectorAll('.notification-card').length;
            const unreadCount = document.querySelectorAll('.notification-card[data-status="unread"]').length;
            const readCount = document.querySelectorAll('.notification-card[data-status="read"]').length;

            notifTabs.forEach(tab => {
                if (tab.getAttribute('data-filter') === 'all') tab.textContent = `All (${allCount})`;
                if (tab.getAttribute('data-filter') === 'unread') tab.textContent = `Unread (${unreadCount})`;
                if (tab.getAttribute('data-filter') === 'read') tab.textContent = `Read (${readCount})`;
            });
        }

        function markCardAsRead(card) {
            if (card.getAttribute('data-status') === 'unread') {
                card.setAttribute('data-status', 'read');
                card.classList.remove('unread-notif');
                card.classList.add('read-notif');

                // Remove the "New" badge
                const newBadge = card.querySelector('.badge-green');
                if (newBadge) newBadge.remove();

                // Remove the "Mark as read" link
                const markLink = card.querySelector('.notif-action');
                if (markLink) markLink.remove();
            }
        }

        // Handle individual "Mark as read" clicks
        document.querySelectorAll('.notif-action').forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const card = e.target.closest('.notification-card');
                if (card) {
                    markCardAsRead(card);
                    updateTabCounts();
                }
            });
        });

        // Handle "Mark All as Read" button
        const markAllBtn = document.getElementById('markAllReadBtn');
        if (markAllBtn) {
            markAllBtn.addEventListener('click', () => {
                document.querySelectorAll('.notification-card[data-status="unread"]').forEach(card => {
                    markCardAsRead(card);
                });
                updateTabCounts();

                // Re-apply current filter logic
                const activeFilter = document.querySelector('.notif-tab.active').getAttribute('data-filter');
                notifCards.forEach(card => {
                    if (activeFilter === 'all') {
                        card.style.display = 'flex';
                    } else {
                        if (card.getAttribute('data-status') === activeFilter) {
                            card.style.display = 'flex';
                        } else {
                            card.style.display = 'none';
                        }
                    }
                });
            });
        }
    }

    // 9. Login & Signup Validation

    let signupEmailValue = '';
    let signupPasswordValue = '';

    async function registerUser(userData, dashboard) {
        try {
            const response = await fetch('https://bissanwalid.pythonanywhere.com/api/users/register/', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(userData)
            });

            const data = await response.json();

            if (!response.ok) {
                const errors = Object.values(data).flat().join('\n');
                alert(errors || 'Registration failed. Please try again.');
                return;
            }

            localStorage.setItem('accessToken', data.tokens.access);
            localStorage.setItem('refreshToken', data.tokens.refresh);
            localStorage.setItem('currentUser', JSON.stringify(data.user));

            alert('Account created successfully!');
            window.location.href = dashboard;

        } catch (error) {
            alert('Could not connect to the server. Make sure Django is running.');
        }
    }

    const loginForm = document.getElementById('loginForm');

    const signupForm = document.getElementById('signupForm');

    if (signupForm) {
        signupForm.addEventListener('submit', (e) => {
            e.preventDefault();

            const password = document.getElementById('signupPassword').value;
            const confirmPassword = document.getElementById('signupConfirmPassword').value;

            if (password !== confirmPassword) {
                alert('Passwords do not match. Please try again.');
                return;
            }

            signupEmailValue = document.getElementById('signupEmail').value;
            signupPasswordValue = password;

            const role = document.querySelector('input[name="role"]:checked').value;

            if (role === 'organization') {
                document.getElementById('step1-container').style.display = 'none';
                document.getElementById('step2-org-container').style.display = 'block';
            } else {
                registerUser({
                    username: signupEmailValue,
                    email: signupEmailValue,
                    password: signupPasswordValue,
                    role: 'volunteer'
                }, 'dashboard.html');
            }
        });
    }

    const signupOrgForm = document.getElementById('signupOrgForm');

    if (signupOrgForm) {
        signupOrgForm.addEventListener('submit', (e) => {
            e.preventDefault();

            registerUser({
                username: signupEmailValue,
                email: signupEmailValue,
                password: signupPasswordValue,
                role: 'organization',
                org_name: document.getElementById('orgName').value,
                website: document.getElementById('orgWebsite').value,
                description: document.getElementById('orgDescription').value
            }, '../org/org-dashboard.html');
        });
    }

    const backToStep1Btn = document.getElementById('backToStep1');

    if (backToStep1Btn) {
        backToStep1Btn.addEventListener('click', () => {
            document.getElementById('step2-org-container').style.display = 'none';
            document.getElementById('step1-container').style.display = 'block';
        });
    }
    // 10. Mobile Filters Toggle
    const filtersToggleBtn = document.querySelector('.btn-filters-toggle');
    const filtersSidebar = document.querySelector('.filters-sidebar');
    if (filtersToggleBtn && filtersSidebar) {
        filtersToggleBtn.addEventListener('click', () => {
            filtersSidebar.classList.toggle('show');
        });
    }

    // 11. Password Toggle and Strength
    const togglePasswordIcons = document.querySelectorAll('.toggle-password');
    togglePasswordIcons.forEach(icon => {
        icon.addEventListener('click', function () {
            const targetId = this.getAttribute('data-target');
            const input = document.getElementById(targetId);
            if (input.type === 'password') {
                input.type = 'text';
                this.classList.remove('fa-eye');
                this.classList.add('fa-eye-slash');
            } else {
                input.type = 'password';
                this.classList.remove('fa-eye-slash');
                this.classList.add('fa-eye');
            }
        });
    });

    const signupPasswordInput = document.getElementById('signupPassword');
    if (signupPasswordInput) {
        const str1 = document.getElementById('str-1');
        const str2 = document.getElementById('str-2');
        const str3 = document.getElementById('str-3');
        const strText = document.getElementById('strengthText');

        signupPasswordInput.addEventListener('input', function () {
            const val = this.value;
            let strength = 0;

            if (val.length >= 8) strength += 1;
            if (val.match(/[A-Za-z]/) && val.match(/[0-9]/)) strength += 1;
            if (val.match(/[@$!%*#?&]/)) strength += 1;

            [str1, str2, str3].forEach(el => el.className = 'strength-bar');
            strText.textContent = '';
            strText.style.color = '#64748b';

            if (val.length > 0) {
                if (strength === 1 || (val.length > 0 && strength === 0)) {
                    str1.classList.add('strength-weak');
                    strText.textContent = 'Weak';
                    strText.style.color = '#ef4444';
                } else if (strength === 2) {
                    str1.classList.add('strength-medium');
                    str2.classList.add('strength-medium');
                    strText.textContent = 'Medium';
                    strText.style.color = '#f59e0b';
                } else if (strength >= 3) {
                    str1.classList.add('strength-strong');
                    str2.classList.add('strength-strong');
                    str3.classList.add('strength-strong');
                    strText.textContent = 'Strong';
                    strText.style.color = '#10b981';
                }
            }
        });
    }
});



// 12. Load Volunteer Profile

document.addEventListener('DOMContentLoaded', () => {

    const profileEmail = document.getElementById('profileEmail');

    if (profileEmail) {
        async function loadProfile() {
            try {
                const token = localStorage.getItem('accessToken');

                if (!token) {
                    alert('Please login first.');
                    window.location.href = 'login.html';
                    return;
                }

                const response = await fetch('https://bissanwalid.pythonanywhere.com/api/users/profile/', {
                    method: 'GET',
                    headers: {
                        'Authorization': `Bearer ${token}`,
                        'Content-Type': 'application/json'
                    }
                });

                if (!response.ok) {
                    alert('Could not load profile information.');
                    return;
                }

                const data = await response.json();

                const cvFileName = document.getElementById('cvFileName');

                if (cvFileName) {
                    cvFileName.innerHTML = '';

                    if (data.cv) {
                        const link = document.createElement('a');
                        link.href = data.cv;
                        link.target = '_blank';
                        link.textContent = decodeURIComponent(data.cv.split('/').pop());

                        link.addEventListener('click', (event) => {
                            event.stopPropagation();
                        });

                        cvFileName.appendChild(link);
                    } else {
                        cvFileName.textContent = 'No CV uploaded';
                    }
                }

                console.log('Profile data:', data);
                console.log('CV URL:', data.cv);
                console.log('CV element:', cvFileName);

                const profileAvatar = document.getElementById('profileAvatar');

                if (data.profile_image) {
                    profileAvatar.innerHTML = '';

                    const img = document.createElement('img');
                    img.src = data.profile_image;
                    img.alt = 'Profile Picture';
                    img.style.width = '100%';
                    img.style.height = '100%';
                    img.style.objectFit = 'cover';
                    img.style.borderRadius = '50%';

                    profileAvatar.appendChild(img);
                }

                profileEmail.value = data.email || '';
                document.getElementById('profileFirstName').value = data.first_name || '';
                document.getElementById('profileLastName').value = data.last_name || '';
                document.getElementById('profilePhone').value = data.phone || '';
                document.getElementById('profileCity').value = data.city || '';
                document.getElementById('profileBio').value = data.bio || '';
                const interestsContainer = document.getElementById('profileInterests');

                if (interestsContainer) {
                    interestsContainer.innerHTML = '';

                    (data.interests || '').split(',').filter(item => item.trim()).forEach(interest => {
                        addInterestTag(interest.trim());
                    });
                }

                const skillsContainer = document.getElementById('profileSkills');
                skillsContainer.innerHTML = '';

                if (data.skills) {
                    data.skills.split(',').forEach(skill => {
                        if (skill.trim()) {
                            const tag = document.createElement('span');
                            tag.className = 'tag skill-tag';

                            const skillText = document.createElement('span');
                            skillText.textContent = skill.trim();

                            const removeIcon = document.createElement('i');
                            removeIcon.className = 'fas fa-times ml-2';
                            removeIcon.style.cursor = 'pointer';

                            removeIcon.addEventListener('click', () => {
                                tag.remove();
                            });

                            tag.appendChild(skillText);
                            tag.appendChild(removeIcon);
                            skillsContainer.appendChild(tag);
                        }
                    });
                }

            } catch (error) {
                alert('Could not connect to the server.');
            }
        }

        loadProfile();
    }
});

// 13. Save Volunteer Profile

const saveProfileBtn = document.getElementById('saveProfileBtn');

if (saveProfileBtn) {
    saveProfileBtn.addEventListener('click', async () => {
        const token = localStorage.getItem('accessToken');

        if (!token) {
            alert('Please login first.');
            window.location.href = 'login.html';
            return;
        }

        const email = document.getElementById('profileEmail').value;
        const phone = document.getElementById('profilePhone').value;
        const firstName = document.getElementById('profileFirstName').value;
        const lastName = document.getElementById('profileLastName').value;
        const city = document.getElementById('profileCity').value;
        const bio = document.getElementById('profileBio').value;
        const interests = Array.from(
            document.querySelectorAll('#profileInterests .interest-tag span')
        ).map(item => item.textContent.trim()).join(', ');
        const skills = Array.from(
            document.querySelectorAll('#profileSkills .skill-tag span:first-child')
        ).map(item => item.textContent.trim()).join(', ');
        try {
            const response = await fetch('https://bissanwalid.pythonanywhere.com/api/users/profile/', {
                method: 'PATCH',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    email: email,
                    phone: phone,
                    first_name: firstName,
                    last_name: lastName,
                    skills: skills,
                    city: city,
                    bio: bio,
                    interests: interests,
                })
            });
            const data = await response.json();

            if (!response.ok) {
                alert('Could not save profile information.');
                return;
            }

            alert('Profile updated successfully!');

        } catch (error) {
            alert('Could not connect to the server.');
        }
    });
}
// 14. Manage Volunteer Skills

const addSkillBtn = document.getElementById('addSkillBtn');
const profileSkills = document.getElementById('profileSkills');

if (addSkillBtn && profileSkills) {

    function renderSkills(skills) {
        profileSkills.innerHTML = '';

        skills.forEach(skill => {
            const span = document.createElement('span');
            span.className = 'tag skill-tag';

            const skillText = document.createElement('span');
            skillText.textContent = skill;

            const removeIcon = document.createElement('i');
            removeIcon.className = 'fas fa-times ml-2';
            removeIcon.style.cursor = 'pointer';

            removeIcon.addEventListener('click', () => {
                span.remove();
            });

            span.appendChild(skillText);
            span.appendChild(removeIcon);
            profileSkills.appendChild(span);
        });
    }

    addSkillBtn.addEventListener('click', () => {
        const skill = prompt('Enter your skill:');

        if (skill && skill.trim()) {
            const existingSkills = Array.from(
                profileSkills.querySelectorAll('.skill-tag span:first-child')
            ).map(item => item.textContent.trim());

            if (existingSkills.includes(skill.trim())) {
                alert('This skill already exists.');
                return;
            }

            existingSkills.push(skill.trim());
            renderSkills(existingSkills);
        }
    });
}


// 15. Upload Volunteer Profile Picture

const profilePhotoInput = document.getElementById('profilePhotoInput');
const profileAvatar = document.getElementById('profileAvatar');

if (profilePhotoInput && profileAvatar) {

    profilePhotoInput.addEventListener('change', async () => {

        const file = profilePhotoInput.files[0];

        if (!file) {
            return;
        }

        if (file.size > 2 * 1024 * 1024) {
            alert('Image size must not exceed 2MB.');
            profilePhotoInput.value = '';
            return;
        }

        if (!['image/jpeg', 'image/png', 'image/gif'].includes(file.type)) {
            alert('Please select a JPG, PNG or GIF image.');
            profilePhotoInput.value = '';
            return;
        }

        const token = localStorage.getItem('accessToken');

        if (!token) {
            alert('Please login first.');
            window.location.href = 'login.html';
            return;
        }

        const formData = new FormData();
        formData.append('profile_image', file);

        try {
            const response = await fetch('https://bissanwalid.pythonanywhere.com/api/users/profile/', {
                method: 'PATCH',
                headers: {
                    'Authorization': `Bearer ${token}`
                },
                body: formData
            });

            const data = await response.json();

            if (!response.ok) {
                alert('Could not upload profile picture.');
                return;
            }

            profileAvatar.innerHTML = '';

            const img = document.createElement('img');
            img.src = data.profile_image;
            img.alt = 'Profile Picture';
            img.style.width = '100%';
            img.style.height = '100%';
            img.style.objectFit = 'cover';
            img.style.borderRadius = '50%';

            profileAvatar.appendChild(img);

            alert('Profile picture uploaded successfully!');

        } catch (error) {
            alert('Could not connect to the server.');
        }
    });
}

// 16. Manage Areas of Interest

const interestsContainer = document.getElementById('profileInterests');
const addInterestBtn = document.getElementById('addInterestBtn');

function addInterestTag(interest) {
    const tag = document.createElement('span');
    tag.className = 'tag tag-green interest-tag';

    const text = document.createElement('span');
    text.textContent = interest;

    const remove = document.createElement('i');
    remove.className = 'fas fa-times ml-2';
    remove.style.cursor = 'pointer';

    remove.addEventListener('click', () => {
        tag.remove();
    });

    tag.appendChild(text);
    tag.appendChild(remove);

    interestsContainer.appendChild(tag);
}

if (addInterestBtn && interestsContainer) {
    addInterestBtn.addEventListener('click', () => {
        const interest = prompt('Enter your area of interest:');

        if (interest && interest.trim()) {
            const exists = Array.from(
                interestsContainer.querySelectorAll('.interest-tag span')
            ).some(item => item.textContent.toLowerCase() === interest.trim().toLowerCase());

            if (!exists) {
                addInterestTag(interest.trim());
            } else {
                alert('This interest already exists.');
            }
        }
    });
}

// 17. Upload Resume / CV

const cvInput = document.getElementById('cvInput');
const cvFileName = document.getElementById('cvFileName');

if (cvInput) {
    cvInput.addEventListener('change', async () => {
        const file = cvInput.files[0];

        if (!file) {
            return;
        }

        const allowedExtensions = ['pdf', 'doc', 'docx'];
        const extension = file.name.split('.').pop().toLowerCase();

        if (!allowedExtensions.includes(extension)) {
            alert('Please upload a PDF or DOC file.');
            cvInput.value = '';
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            alert('File size must not exceed 5MB.');
            cvInput.value = '';
            return;
        }

        const token = localStorage.getItem('accessToken');

        if (!token) {
            alert('Please login first.');
            window.location.href = 'login.html';
            return;
        }

        const formData = new FormData();
        formData.append('cv', file);

        try {
            const response = await fetch('https://bissanwalid.pythonanywhere.com/api/users/profile/', {
                method: 'PATCH',
                headers: {
                    'Authorization': `Bearer ${token}`
                },
                body: formData
            });

            const data = await response.json();

            if (!response.ok) {
                alert('Could not upload CV.');
                console.log(data);
                return;
            }

            cvFileName.textContent = file.name;
            alert('CV uploaded successfully!');

        } catch (error) {
            alert('Could not connect to the server.');
        }
    });
}

// 18. Logout

const logoutBtn = document.getElementById('logoutButton');

if (logoutBtn) {
    logoutBtn.addEventListener('click', (event) => {
        event.preventDefault();

        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        localStorage.removeItem('currentUser');

        window.location.href = '/jusoor-walaa-frontend-updates/volnteer/login.html';
    });
}


// 19. Load Volunteer Dashboard

const dashboardUserName = document.getElementById('dashboardUserName');

if (dashboardUserName) {
    async function loadDashboard() {
        const token = localStorage.getItem('accessToken');

        if (!token) {
            alert('Please login first.');
            window.location.href = 'login.html';
            return;
        }

        try {
            const headers = {
                'Authorization': `Bearer ${token}`
            };

            const [profileResponse, statsResponse] = await Promise.all([
                fetch('https://bissanwalid.pythonanywhere.com/api/users/profile/', {
                    headers: headers
                }),
                fetch('https://bissanwalid.pythonanywhere.com/api/applications/stats/', {
                    headers: headers
                })
            ]);

            if (!profileResponse.ok || !statsResponse.ok) {
                alert('Could not load dashboard information.');
                return;
            }

            const profile = await profileResponse.json();
            const stats = await statsResponse.json();

            dashboardUserName.textContent =
                profile.first_name || profile.username || 'Volunteer';

            document.getElementById('totalHours').textContent =
                stats.total_hours;

            document.getElementById('impactScore').textContent =
                stats.total_hours * 10;

            document.getElementById('acceptedApplications').textContent =
                stats.accepted_count;

            document.getElementById('applicationsCount').textContent =
                `Out of ${stats.applications_count} applications`;

        } catch (error) {
            alert('Could not connect to the server.');
        }
    }

    loadDashboard();
}

// 20. Load Recent Applications

const recentApplications = document.getElementById('recentApplications');

if (recentApplications) {
    async function loadRecentApplications() {
        const token = localStorage.getItem('accessToken');

        if (!token) {
            return;
        }

        try {
            const response = await fetch('https://bissanwalid.pythonanywhere.com/api/applications/my/', {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });

            if (!response.ok) {
                recentApplications.innerHTML =
                    '<p class="text-muted text-sm">Could not load applications.</p>';
                return;
            }

            const data = await response.json();
            const applications = data.results;

            recentApplications.innerHTML = '';

            if (applications.length === 0) {
                recentApplications.innerHTML =
                    '<p class="text-muted text-sm">You have no applications yet.</p>';
                return;
            }

            applications.slice(0, 3).forEach(application => {
                const item = document.createElement('div');
                item.className = 'application-item';

                const details = document.createElement('div');
                details.className = 'app-details';

                const title = document.createElement('h6');
                title.textContent = application.opportunity.title;

                const date = document.createElement('p');
                date.className = 'text-xs text-muted';
                date.textContent = 'Applied: ' +
                    new Date(application.applied_date).toLocaleDateString();

                const status = document.createElement('span');
                status.className = application.status === 'accepted'
                    ? 'badge badge-green'
                    : 'badge badge-gray';

                status.textContent = application.status;

                details.appendChild(title);
                details.appendChild(date);

                item.appendChild(details);
                item.appendChild(status);

                recentApplications.appendChild(item);
            });

        } catch (error) {
            recentApplications.innerHTML =
                '<p class="text-muted text-sm">Could not connect to the server.</p>';
        }
    }

    loadRecentApplications();
}

// 21. Load Upcoming Activities

const upcomingActivitiesList = document.getElementById('upcomingActivitiesList');

if (upcomingActivitiesList) {
    async function loadUpcomingActivities() {
        const token = localStorage.getItem('accessToken');

        if (!token) {
            return;
        }

        try {
            const response = await fetch('https://bissanwalid.pythonanywhere.com/api/applications/my/', {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });

            if (!response.ok) {
                upcomingActivitiesList.innerHTML =
                    '<p class="text-muted text-sm">Could not load activities.</p>';
                return;
            }

            const data = await response.json();
            const today = new Date();
            today.setHours(0, 0, 0, 0);

            const activities = data.results.filter(application => {
                const startDate = new Date(
                    application.opportunity.start_date + 'T00:00:00'
                );

                return application.status === 'accepted' && startDate >= today;
            });

            document.getElementById('upcomingActivities').textContent =
                activities.length;

            upcomingActivitiesList.innerHTML = '';

            if (activities.length === 0) {
                upcomingActivitiesList.innerHTML =
                    '<p class="text-muted text-sm">No upcoming activities.</p>';
                return;
            }

            activities.forEach(application => {
                const opportunity = application.opportunity;

                const item = document.createElement('div');
                item.className = 'activity-item';

                const icon = document.createElement('div');
                icon.className = 'activity-icon';
                icon.innerHTML = '<i class="far fa-calendar"></i>';

                const details = document.createElement('div');
                details.className = 'activity-details';

                const title = document.createElement('h6');
                title.textContent = opportunity.title;

                const location = document.createElement('p');
                location.className = 'text-muted text-xs mb-1';
                location.textContent = opportunity.location;

                const date = document.createElement('p');
                date.className = 'text-xs text-muted';
                date.textContent =
                    new Date(opportunity.start_date + 'T00:00:00').toLocaleDateString()
                    + ' | ' + opportunity.hours + 'h';

                const status = document.createElement('span');
                status.className = 'badge badge-green';
                status.textContent = 'confirmed';

                details.appendChild(title);
                details.appendChild(location);
                details.appendChild(date);

                item.appendChild(icon);
                item.appendChild(details);
                item.appendChild(status);

                upcomingActivitiesList.appendChild(item);
            });

        } catch (error) {
            upcomingActivitiesList.innerHTML =
                '<p class="text-muted text-sm">Could not connect to the server.</p>';
        }
    }

    loadUpcomingActivities();
}

// 22. Load Recommended Opportunities

const recommendedOpportunities = document.getElementById('recommendedOpportunities');

if (recommendedOpportunities) {
    async function loadRecommendedOpportunities() {
        try {
            const response = await fetch('https://bissanwalid.pythonanywhere.com/api/opportunities/');

            if (!response.ok) {
                recommendedOpportunities.innerHTML =
                    '<p class="text-muted text-sm">Could not load opportunities.</p>';
                return;
            }

            const data = await response.json();
            const opportunities = data.results || data;

            recommendedOpportunities.innerHTML = '';

            if (opportunities.length === 0) {
                recommendedOpportunities.innerHTML =
                    '<p class="text-muted text-sm">No opportunities available.</p>';
                return;
            }

            opportunities.slice(0, 2).forEach(opportunity => {
                const card = document.createElement('div');
                card.className = 'opp-card detailed-card';
                card.style.boxShadow = 'none';

                const organization = opportunity.organization
                    ? opportunity.organization.org_name
                    : 'Organization';

                const category = opportunity.category
                    ? opportunity.category.name
                    : 'General';

                card.innerHTML = `
                    <div class="opp-content">
                        <div class="card-title-row">
                            <h4 class="opp-title" style="font-size: 1.1rem">
                                ${opportunity.title}
                            </h4>
                            <span class="tag tag-green">${category}</span>
                        </div>

                        <p class="opp-company text-sm mb-3">${organization}</p>

                        <div class="opp-meta-list" style="grid-template-columns: 1fr">
                            <div class="meta-item">
                                <i class="fas fa-map-marker-alt"></i>
                                ${opportunity.location}
                            </div>

                            <div class="meta-item">
                                <i class="far fa-calendar-alt"></i>
                                ${opportunity.start_date}
                            </div>

                            <div class="meta-item">
                                <i class="far fa-clock"></i>
                                ${opportunity.hours} hours
                            </div>

                            <div class="meta-item">
                                <i class="fas fa-user-friends"></i>
                                ${opportunity.applications_count}/${opportunity.capacity} volunteers
                            </div>
                        </div>

                        <a href="details.html?id=${opportunity.id}"
                           class="btn btn-primary btn-full mt-3">
                            View Details
                        </a>
                    </div>
                `;

                recommendedOpportunities.appendChild(card);
            });

        } catch (error) {
            recommendedOpportunities.innerHTML =
                '<p class="text-muted text-sm">Could not connect to the server.</p>';
        }
    }

    loadRecommendedOpportunities();
}



// 23. Load Monthly Volunteer Goal

const monthlyHoursElement = document.getElementById('monthlyHours');
const currentMonthElement = document.getElementById('currentMonth');
const monthlyGoalProgressElement = document.getElementById('monthlyGoalProgress');
const monthlyGoalMessageElement = document.getElementById('monthlyGoalMessage');

if (monthlyHoursElement && currentMonthElement &&
    monthlyGoalProgressElement && monthlyGoalMessageElement) {

    async function loadMonthlyGoal() {
        try {
            const token = localStorage.getItem('accessToken');

            const response = await fetch(
                'https://bissanwalid.pythonanywhere.com/api/applications/stats/',
                {
                    headers: {
                        'Authorization': `Bearer ${token}`
                    }
                }
            );

            if (!response.ok) {
                throw new Error('Failed to load monthly stats');
            }

            const data = await response.json();

            const monthlyHours = data.monthly_hours || 0;
            const goal = 20;
            const percentage = Math.min((monthlyHours / goal) * 100, 100);
            const remainingHours = Math.max(goal - monthlyHours, 0);

            monthlyHoursElement.textContent = `${monthlyHours} hours`;

            currentMonthElement.textContent =
                new Date().toLocaleDateString('en-US', {
                    month: 'long',
                    year: 'numeric'
                });

            monthlyGoalProgressElement.style.width = `${percentage}%`;

            monthlyGoalMessageElement.textContent =
                monthlyHours >= goal
                    ? 'Congratulations! You reached your monthly goal!'
                    : `You're doing great! Just ${remainingHours} more hours to reach your goal.`;

        } catch (error) {
            console.error('Error loading monthly goal:', error);
            monthlyGoalMessageElement.textContent =
                'Could not load monthly progress.';
        }
    }

    loadMonthlyGoal();
}

// 24. Load Volunteer Achievements

const achievementsGrid = document.getElementById('achievementsGrid');

if (achievementsGrid) {
    async function loadAchievements() {
        try {
            const token = localStorage.getItem('accessToken');

            const response = await fetch(
                'https://bissanwalid.pythonanywhere.com/api/applications/stats/',
                {
                    headers: {
                        'Authorization': `Bearer ${token}`
                    }
                }
            );

            if (!response.ok) {
                throw new Error('Failed to load achievements');
            }

            const stats = await response.json();

            const achievements = [
                {
                    title: 'First Step',
                    description: 'Complete your first volunteer activity',
                    active: stats.total_activities >= 1
                },
                {
                    title: 'Team Player',
                    description: 'Volunteer with 5 different organizations',
                    active: stats.organizations_count >= 5
                },
                {
                    title: 'Century Club',
                    description: 'Complete 100 volunteer hours',
                    active: stats.total_hours >= 100
                },
                {
                    title: 'Leader',
                    description: 'Lead a volunteer project',
                    active: false
                }
            ];

            achievementsGrid.innerHTML = '';

            achievements.forEach(achievement => {
                const card = document.createElement('div');

                card.className = achievement.active
                    ? 'achievement-card active-achievement'
                    : 'achievement-card inactive-achievement';

                card.innerHTML = `
                    <i class="fas fa-medal mb-2"></i>
                    <h6>${achievement.title}</h6>
                    <p class="text-xs text-muted">
                        ${achievement.description}
                    </p>
                `;

                achievementsGrid.appendChild(card);
            });

        } catch (error) {
            console.error('Error loading achievements:', error);

            achievementsGrid.innerHTML =
                '<p class="text-muted text-sm">Could not load achievements.</p>';
        }
    }

    loadAchievements();
}


// 25. Load Volunteer Notifications

const notificationsContainer = document.getElementById('notificationsContainer');

if (notificationsContainer) {
    let allNotifications = [];
    let currentFilter = 'all';

    async function loadNotifications() {
        try {
            const token = localStorage.getItem('accessToken');

            if (!token) {
                alert('Please login first.');
                window.location.href = 'login.html';
                return;
            }

            const response = await fetch(
                'https://bissanwalid.pythonanywhere.com/api/notifications/',
                {
                    headers: {
                        'Authorization': `Bearer ${token}`
                    }
                }
            );

            if (!response.ok) {
                throw new Error('Failed to load notifications');
            }

            const data = await response.json();
            allNotifications = data.results || data;

            updateNotificationCounts();
            displayNotifications();

        } catch (error) {
            console.error('Error loading notifications:', error);
            notificationsContainer.innerHTML =
                '<p class="text-muted text-sm">Could not load notifications.</p>';
        }
    }

    function updateNotificationCounts() {
        const unreadCount = allNotifications.filter(
            notification => !notification.is_read
        ).length;

        const readCount = allNotifications.length - unreadCount;

        document.getElementById('allCount').textContent =
            allNotifications.length;

        document.getElementById('unreadCount').textContent =
            unreadCount;

        document.getElementById('readCount').textContent =
            readCount;
    }

    function displayNotifications() {
        notificationsContainer.innerHTML = '';

        const filteredNotifications = allNotifications.filter(notification => {
            if (currentFilter === 'unread') {
                return !notification.is_read;
            }

            if (currentFilter === 'read') {
                return notification.is_read;
            }

            return true;
        });

        if (filteredNotifications.length === 0) {
            notificationsContainer.innerHTML =
                '<p class="text-muted text-sm">No notifications found.</p>';
            return;
        }

        filteredNotifications.forEach(notification => {
            const card = document.createElement('div');

            card.className = notification.is_read
                ? 'notification-card read-notif mb-3'
                : 'notification-card unread-notif mb-3';

            let icon = 'fa-bell';
            let color = 'text-muted';

            if (notification.type === 'application_status') {
                icon = 'fa-check';
                color = 'text-green';
            } else if (notification.type === 'new_opportunity') {
                icon = 'fa-info-circle';
                color = 'text-blue';
            } else if (notification.type === 'reminder') {
                icon = 'fa-calendar';
                color = 'text-dark';
            } else if (notification.type === 'message') {
                icon = 'fa-envelope';
                color = 'text-yellow';
            }

            const date = new Date(notification.created_at);
            const notificationDate = date.toLocaleString('en-US', {
                dateStyle: 'medium',
                timeStyle: 'short'
            });

            card.innerHTML = `
                <div class="notif-icon ${color}">
                    <i class="fas ${icon}"></i>
                </div>

                <div class="notif-content">
                    <div class="d-flex justify-content-between align-items-start">
                        <h6 class="mb-1 text-dark">${notification.title}</h6>
                        ${notification.is_read ? '' : '<span class="badge badge-green ml-2">New</span>'}
                    </div>

                    <p class="text-sm text-muted mb-2">
                        ${notification.message}
                    </p>

                    <div class="d-flex justify-content-between align-items-end">
                        <span class="text-xs text-muted">${notificationDate}</span>

                        ${notification.is_read ? '' : `
                            <a href="#" class="text-dark text-sm font-weight-medium notif-action"
                               data-id="${notification.id}">
                                Mark as read
                            </a>
                        `}
                    </div>
                </div>
            `;

            notificationsContainer.appendChild(card);
        });
    }

    document.querySelectorAll('.notif-tab').forEach(tab => {
        tab.addEventListener('click', event => {
            event.preventDefault();

            document.querySelectorAll('.notif-tab').forEach(item => {
                item.classList.remove('active');
            });

            tab.classList.add('active');
            currentFilter = tab.dataset.filter;

            displayNotifications();
        });
    });

    notificationsContainer.addEventListener('click', async event => {
        const button = event.target.closest('.notif-action');

        if (!button) return;

        event.preventDefault();

        const notificationId = button.dataset.id;
        const token = localStorage.getItem('accessToken');

        try {
            const response = await fetch(
                `https://bissanwalid.pythonanywhere.com/api/notifications/${notificationId}/read/`,
                {
                    method: 'PUT',
                    headers: {
                        'Authorization': `Bearer ${token}`
                    }
                }
            );

            if (!response.ok) {
                throw new Error('Failed to mark notification as read');
            }

            const notification = allNotifications.find(
                item => item.id == notificationId
            );

            if (notification) {
                notification.is_read = true;
            }

            updateNotificationCounts();
            displayNotifications();

        } catch (error) {
            alert('Could not update notification.');
        }
    });

    const markAllReadBtn = document.getElementById('markAllReadBtn');

    if (markAllReadBtn) {
        markAllReadBtn.addEventListener('click', async () => {
            const token = localStorage.getItem('accessToken');

            try {
                const response = await fetch(
                    'https://bissanwalid.pythonanywhere.com/api/notifications/read-all/',
                    {
                        method: 'PUT',
                        headers: {
                            'Authorization': `Bearer ${token}`
                        }
                    }
                );

                if (!response.ok) {
                    throw new Error('Failed to mark all notifications as read');
                }

                allNotifications.forEach(notification => {
                    notification.is_read = true;
                });

                updateNotificationCounts();
                displayNotifications();

            } catch (error) {
                alert('Could not mark all notifications as read.');
            }
        });
    }

    loadNotifications();
}


// 26. Apply for Opportunity

const applyNowBtn = document.getElementById('applyNowBtn');
const opportunityIdInput = document.getElementById('opportunityId');

const urlParams = new URLSearchParams(window.location.search);
const pageOpportunityId = urlParams.get('id');

if (opportunityIdInput) {
    opportunityIdInput.value = pageOpportunityId || '';
}

if (applyNowBtn) {
    applyNowBtn.addEventListener('click', async function () {
        const token = localStorage.getItem('accessToken');

        const opportunityId =
            new URLSearchParams(window.location.search).get('id');

        if (!token) {
            const currentPage = window.location.pathname + window.location.search;
            window.location.href = `login.html?next=${encodeURIComponent(currentPage)}`;
            return;
        }

        if (!opportunityId) {
            alert('Opportunity ID not found.');
            return;
        }

        try {
            const response = await fetch('https://bissanwalid.pythonanywhere.com/api/applications/', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    opportunity: Number(opportunityId)
                })
            });

            const data = await response.json();

            if (response.ok) {
                alert('Your application has been submitted successfully!');
                applyNowBtn.disabled = true;
                applyNowBtn.textContent = 'Applied';
            } else {
                alert(data.error || data.opportunity?.[0] || 'Could not submit your application.');
            }

        } catch (error) {
            console.error('Application error:', error);
            alert('Could not connect to the server.');
        }
    });
}




// 27. Load Opportunities Page

const opportunitiesContainer = document.getElementById('opportunitiesContainer');

if (opportunitiesContainer) {

    fetch('https://bissanwalid.pythonanywhere.com/api/opportunities/')
        .then(response => {
            if (!response.ok) {
                throw new Error('Could not load opportunities.');
            }

            return response.json();
        })
        .then(data => {

            const opportunities = Array.isArray(data) ? data : data.results || [];

            const sortSelect = document.getElementById('sortOpportunities');
            const searchInput = document.getElementById('opportunitySearchInput');
            const searchButton = document.getElementById('opportunitySearchBtn');

            window.opportunitySearchQuery = '';
            const resultsCount = document.getElementById('opportunitiesCount');
            const paginationContainer = document.getElementById('opportunitiesPagination');

            const opportunitiesPerPage = 3;
            let currentPage = 1;

            window.renderOpportunities = function (resetPage = false) {

                if (resetPage) {
                    currentPage = 1;
                }

                opportunitiesContainer.innerHTML = '';

                const filteredOpportunities =
                    typeof window.getFilteredOpportunities === 'function'
                        ? window.getFilteredOpportunities(opportunities)
                        : opportunities;

                const totalPages = Math.ceil(
                    filteredOpportunities.length / opportunitiesPerPage
                );

                if (totalPages > 0 && currentPage > totalPages) {
                    currentPage = totalPages;
                }

                if (filteredOpportunities.length === 0) {

                    opportunitiesContainer.innerHTML =
                        '<p class="text-muted">No opportunities available.</p>';

                    if (resultsCount) {
                        resultsCount.textContent = 'Showing 0 opportunities';
                    }

                    if (paginationContainer) {
                        paginationContainer.innerHTML = '';
                    }

                    return;
                }

                const startIndex = (currentPage - 1) * opportunitiesPerPage;

                const paginatedOpportunities = filteredOpportunities.slice(
                    startIndex,
                    startIndex + opportunitiesPerPage
                );

                paginatedOpportunities.forEach(opportunity => {

                    const image = opportunity.image;

                    const card = document.createElement('div');
                    card.className = 'opp-card detailed-card';

                    card.innerHTML = `
                        ${image
                            ? `<img src="${image}" alt="${opportunity.title}" class="opp-img">`
                            : `<div class="opp-img opp-image-placeholder">JUSOOR</div>`
                        }

                        <div class="opp-content">

                            <div class="card-title-row">
                                <h3 class="opp-title">${opportunity.title}</h3>

                                <span class="tag tag-green">
                                    ${opportunity.category?.name || 'General'}
                                </span>
                            </div>

                            <p class="opp-company mb-3">
                                ${opportunity.organization?.org_name || 'Unknown Organization'}
                            </p>

                            <div class="opp-meta-list">

                                <div class="meta-item">
                                    <i class="fas fa-map-marker-alt"></i>
                                    ${opportunity.location || 'Not specified'}
                                </div>

                                <div class="meta-item">
                                    <i class="far fa-calendar-alt"></i>
                                    ${opportunity.start_date || 'Not specified'}
                                </div>

                                <div class="meta-item">
                                    <i class="far fa-clock"></i>
                                    ${opportunity.hours || 0} hours
                                </div>

                                <div class="meta-item">
                                    <i class="fas fa-user-friends"></i>
                                    ${opportunity.applications_count || 0}/${opportunity.capacity || 0} volunteers
                                </div>

                            </div>

                            <a href="details.html?id=${opportunity.id}"
                               class="btn btn-primary btn-full">
                                View Details
                            </a>

                        </div>
                    `;

                    opportunitiesContainer.appendChild(card);
                });

                if (resultsCount) {
                    resultsCount.textContent =
                        `Showing ${filteredOpportunities.length} opportunities`;
                }

                renderPagination(totalPages);
            };

            function renderPagination(totalPages) {

                if (!paginationContainer) return;

                paginationContainer.innerHTML = '';

                if (totalPages <= 1) return;

                function createPageButton(text, page, disabled = false, active = false) {

                    const button = document.createElement('button');

                    button.type = 'button';
                    button.className = 'page-link';
                    button.textContent = text;
                    button.disabled = disabled;

                    if (active) {
                        button.classList.add('active');
                    }

                    button.addEventListener('click', () => {
                        currentPage = page;
                        window.renderOpportunities();
                    });

                    paginationContainer.appendChild(button);
                }

                createPageButton('Previous', currentPage - 1, currentPage === 1);

                for (let page = 1; page <= totalPages; page++) {
                    createPageButton(
                        page,
                        page,
                        false,
                        page === currentPage
                    );
                }

                createPageButton('Next', currentPage + 1, currentPage === totalPages);
            }

            function sortOpportunities() {

                if (!sortSelect) return;

                const sortValue = sortSelect.value;

                if (sortValue === 'latest') {
                    opportunities.sort((a, b) =>
                        new Date(b.created_at) - new Date(a.created_at)
                    );

                } else if (sortValue === 'oldest') {
                    opportunities.sort((a, b) =>
                        new Date(a.created_at) - new Date(b.created_at)
                    );

                } else if (sortValue === 'popular') {
                    opportunities.sort((a, b) =>
                        (b.applications_count || 0) - (a.applications_count || 0)
                    );
                }

                window.renderOpportunities(true);
            }

            if (sortSelect) {
                sortSelect.addEventListener('change', sortOpportunities);
            }

            // Search Opportunities
            function applySearch() {

                window.opportunitySearchQuery = searchInput.value.trim().toLowerCase();

                window.renderOpportunities(true);
            }

            if (searchInput) {
                searchInput.addEventListener('input', applySearch);

                searchInput.addEventListener('keydown', event => {
                    if (event.key === 'Enter') {
                        applySearch();
                    }
                });
            }

            if (searchButton) {
                searchButton.addEventListener('click', applySearch);
            }

            window.renderOpportunities();

        })
        .catch(error => {

            console.error('Opportunities error:', error);

            opportunitiesContainer.innerHTML =
                '<p class="text-danger">Could not load opportunities.</p>';

        });
}


// 28. Load My Applications Page

const applicationsContainer = document.getElementById('applicationsContainer');

if (applicationsContainer) {

    async function loadMyApplications() {
        const token = localStorage.getItem('accessToken');

        if (!token) {
            applicationsContainer.innerHTML =
                '<p class="text-muted">Please login first.</p>';
            return;
        }

        try {
            const headers = {
                'Authorization': `Bearer ${token}`
            };

            const [applicationsResponse, participationResponse] = await Promise.all([
                fetch('https://bissanwalid.pythonanywhere.com/api/applications/my/', {
                    headers: headers
                }),
                fetch('https://bissanwalid.pythonanywhere.com/api/applications/participation/my/', {
                    headers: headers
                })
            ]);

            if (!applicationsResponse.ok) {
                throw new Error('Could not load applications.');
            }

            const applicationsData = await applicationsResponse.json();
            const applications = Array.isArray(applicationsData)
                ? applicationsData
                : applicationsData.results || [];

            let participations = [];

            if (participationResponse.ok) {
                const participationData = await participationResponse.json();

                participations = Array.isArray(participationData)
                    ? participationData
                    : participationData.results || [];
            }

            const completedIds = participations
                .filter(item => item.verified)
                .map(item => item.opportunity.id);

            applicationsContainer.innerHTML = '';

            const counts = {
                all: applications.length,
                accepted: 0,
                pending: 0,
                completed: 0,
                rejected: 0
            };

            applications.forEach(application => {
                const opportunity = application.opportunity;
                const isCompleted = completedIds.includes(opportunity.id);

                let status = application.status;
                let statusText = 'Under Review';
                let badgeClass = 'badge-gray';

                if (isCompleted) {
                    status = 'completed';
                    statusText = 'Completed';
                    badgeClass = 'badge-green';
                    counts.completed++;
                } else if (application.status === 'accepted') {
                    statusText = 'Accepted';
                    badgeClass = 'badge-green';
                    counts.accepted++;
                } else if (application.status === 'rejected') {
                    statusText = 'Rejected';
                    badgeClass = 'badge-gray';
                    counts.rejected++;
                } else if (application.status === 'under_review') {
                    status = 'pending';
                    statusText = 'Pending';
                    counts.pending++;
                } else if (application.status === 'withdrawn') {
                    statusText = 'Withdrawn';
                }

                const card = document.createElement('div');
                card.className = 'app-full-card content-box mb-4';
                card.dataset.status = status;

                const title = document.createElement('h5');
                title.textContent = opportunity.title;

                const statusBadge = document.createElement('span');
                statusBadge.className = `badge ${badgeClass}`;
                statusBadge.textContent = statusText;

                const date = document.createElement('p');
                date.className = 'text-muted text-sm';
                date.textContent = 'Applied: ' +
                    new Date(application.applied_date).toLocaleDateString();

                const location = document.createElement('p');
                location.className = 'text-muted text-sm';
                location.textContent =
                    'Location: ' + (opportunity.location || 'Not specified');

                const hours = document.createElement('p');
                hours.className = 'text-muted text-sm';
                hours.textContent =
                    'Hours: ' + (opportunity.hours || 0);

                card.appendChild(title);
                card.appendChild(statusBadge);
                card.appendChild(date);
                card.appendChild(location);
                card.appendChild(hours);

                if (application.status === 'under_review' || application.status === 'accepted') {
                    const withdrawButton = document.createElement('button');

                    withdrawButton.textContent = 'Withdraw Application';
                    withdrawButton.className = 'btn btn-outline-danger mt-3';

                    withdrawButton.addEventListener('click', async () => {
                        if (!confirm('Are you sure you want to withdraw this application?')) {
                            return;
                        }

                        try {
                            const response = await fetch(
                                `https://bissanwalid.pythonanywhere.com/api/applications/${application.id}/withdraw/`,
                                {
                                    method: 'DELETE',
                                    headers: {
                                        'Authorization': `Bearer ${token}`
                                    }
                                }
                            );

                            const data = await response.json();

                            if (response.ok) {
                                alert('Application withdrawn successfully.');
                                loadMyApplications();
                            } else {
                                alert(data.error || 'Could not withdraw application.');
                            }

                        } catch (error) {
                            alert('Could not connect to the server.');
                        }
                    });

                    card.appendChild(withdrawButton);
                }

                if (application.feedback) {
                    const feedback = document.createElement('p');
                    feedback.className = 'text-sm';
                    feedback.textContent = 'Feedback: ' + application.feedback;
                    card.appendChild(feedback);
                }

                applicationsContainer.appendChild(card);
            });

            // Update Filter Counts
            document.querySelectorAll('.app-filter-tab').forEach(tab => {
                const filter = tab.dataset.filter;

                if (counts[filter] !== undefined) {
                    const labels = {
                        all: 'All Applications',
                        accepted: 'Accepted',
                        pending: 'Pending',
                        completed: 'Completed',
                        rejected: 'Rejected'
                    };

                    tab.textContent = `${labels[filter]} (${counts[filter]})`;
                }
            });

            if (applications.length === 0) {
                applicationsContainer.innerHTML =
                    '<p class="text-muted">You have no applications yet.</p>';
            }

            // Applications Filtering
            const filterTabs = document.querySelectorAll('.app-filter-tab');

            filterTabs.forEach(tab => {
                tab.addEventListener('click', event => {
                    event.preventDefault();

                    filterTabs.forEach(item => item.classList.remove('active'));
                    tab.classList.add('active');

                    const filter = tab.dataset.filter;

                    document.querySelectorAll('.app-full-card').forEach(card => {
                        card.style.display =
                            filter === 'all' || card.dataset.status === filter
                                ? ''
                                : 'none';
                    });
                });
            });

        } catch (error) {
            console.error('Applications error:', error);

            applicationsContainer.innerHTML =
                '<p class="text-danger">Could not load applications.</p>';
        }
    }

    loadMyApplications();
}

// 29. Load Volunteer Hours Statistics

const totalHoursElement = document.getElementById('totalHours');

if (totalHoursElement) {
    async function loadVolunteerStats() {
        const token = localStorage.getItem('accessToken');

        if (!token) return;

        try {
            const response = await fetch(
                'https://bissanwalid.pythonanywhere.com/api/applications/stats/',
                {
                    headers: {
                        'Authorization': `Bearer ${token}`
                    }
                }
            );

            if (!response.ok) {
                throw new Error('Could not load volunteer statistics.');
            }

            const data = await response.json();

            document.getElementById('totalHours').textContent =
                data.total_hours;

            document.getElementById('monthlyHours').textContent =
                data.monthly_hours + ' hours this month';

            document.getElementById('totalActivities').textContent =
                data.total_activities;

            document.getElementById('organizationsCount').textContent =
                'Across ' + data.organizations_count + ' organizations';

        } catch (error) {
            console.error('Volunteer stats error:', error);
        }
    }

    loadVolunteerStats();
}
// 30. Load Volunteer Activity Log

const activityLogBody = document.getElementById('activityLogBody');

if (activityLogBody) {
    async function loadActivityLog() {
        const token = localStorage.getItem('accessToken');

        if (!token) return;

        try {
            const response = await fetch(
                'https://bissanwalid.pythonanywhere.com/api/applications/participation/my/',
                {
                    headers: {
                        'Authorization': `Bearer ${token}`
                    }
                }
            );

            if (!response.ok) {
                throw new Error('Could not load activities.');
            }

            const data = await response.json();

            const participations = Array.isArray(data)
                ? data
                : data.results || [];

            activityLogBody.innerHTML = '';

            if (participations.length === 0) {
                activityLogBody.innerHTML = `
                    <tr>
                        <td colspan="6" class="text-center">
                            No activities recorded yet.
                        </td>
                    </tr>
                `;
                return;
            }

            participations.forEach(item => {
                const row = document.createElement('tr');

                const activity = item.opportunity.title;
                const organization = item.opportunity.organization || 'Not available';
                const category = item.opportunity.category || 'Not available';
                const date = item.completion_date || 'Not available';
                const hours = item.hours_completed + 'h';
                const status = item.verified ? 'Verified' : 'Pending';

                row.innerHTML = `
                    <td>${activity}</td>
                    <td>${organization}</td>
                    <td><span class="tag tag-outline">${category}</span></td>
                    <td>${date}</td>
                    <td>${hours}</td>
                    <td>
                        <span class="badge ${item.verified ? 'badge-green' : 'badge-gray'}">
                            ${status}
                        </span>
                    </td>
                `;

                activityLogBody.appendChild(row);
            });

        } catch (error) {
            console.error('Activity log error:', error);

            activityLogBody.innerHTML = `
                <tr>
                    <td colspan="6" class="text-center">
                        Could not load activities.
                    </td>
                </tr>
            `;
        }
    }

    loadActivityLog();
}

// 31. Load Volunteer Certificates

const certificatesGrid = document.getElementById('certificatesGrid');

if (certificatesGrid) {

    async function loadCertificates() {
        const token = localStorage.getItem('accessToken');

        if (!token) {
            certificatesGrid.innerHTML =
                '<p class="text-muted">Please login first.</p>';
            return;
        }

        try {
            const response = await fetch(
                'https://bissanwalid.pythonanywhere.com/api/applications/certificates/',
                {
                    headers: {
                        'Authorization': `Bearer ${token}`
                    }
                }
            );

            if (!response.ok) {
                throw new Error('Could not load certificates.');
            }

            const data = await response.json();

            const certificates = Array.isArray(data)
                ? data
                : data.results || [];

            certificatesGrid.innerHTML = '';

            document.getElementById('certificatesCount').textContent =
                certificates.length;

            if (certificates.length === 0) {
                certificatesGrid.innerHTML =
                    '<p class="text-muted">No certificates earned yet.</p>';
                return;
            }

            certificates.forEach(certificate => {
                const card = document.createElement('div');
                card.className = 'certificate-card';

                const header = document.createElement('div');
                header.className = 'cert-header';

                const icon = document.createElement('i');
                icon.className = 'fas fa-award text-green cert-icon';

                const downloadButton = document.createElement('button');
                downloadButton.className = 'btn btn-primary btn-sm';
                downloadButton.innerHTML =
                    '<i class="fas fa-download mr-1"></i> Download';

                downloadButton.addEventListener('click', async () => {
                    try {
                        const downloadResponse = await fetch(
                            `https://bissanwalid.pythonanywhere.com/api/applications/certificates/${certificate.id}/download/`,
                            {
                                headers: {
                                    'Authorization': `Bearer ${token}`
                                }
                            }
                        );

                        if (!downloadResponse.ok) {
                            throw new Error('Download failed.');
                        }

                        const blob = await downloadResponse.blob();
                        const url = URL.createObjectURL(blob);

                        const link = document.createElement('a');
                        link.href = url;
                        link.download =
                            `jusoor_certificate_${certificate.id}.pdf`;

                        document.body.appendChild(link);
                        link.click();
                        link.remove();

                        URL.revokeObjectURL(url);

                    } catch (error) {
                        console.error('Download error:', error);
                        alert('Could not download certificate.');
                    }
                });

                header.appendChild(icon);
                header.appendChild(downloadButton);

                const title = document.createElement('h6');
                title.className = 'mb-1';
                title.textContent =
                    certificate.opportunity.title + ' Volunteer Certificate';

                const date = document.createElement('p');
                date.className = 'text-sm text-muted mb-2';
                date.textContent =
                    'Completion Date: ' +
                    (certificate.completion_date || 'Not available');

                const hours = document.createElement('p');
                hours.className = 'text-sm font-weight-bold';
                hours.textContent =
                    certificate.hours_completed + ' hours';

                card.appendChild(header);
                card.appendChild(title);
                card.appendChild(date);
                card.appendChild(hours);

                certificatesGrid.appendChild(card);
            });

        } catch (error) {
            console.error('Certificates error:', error);

            certificatesGrid.innerHTML =
                '<p class="text-danger">Could not load certificates.</p>';
        }
    }

    loadCertificates();
}


// 32. Load Yearly Volunteer Goal

const yearlyHoursElement = document.getElementById('yearlyHours');
const yearlyProgressElement = document.getElementById('yearlyProgress');
const yearlyRemainingElement = document.getElementById('yearlyRemaining');

if (yearlyHoursElement && yearlyProgressElement && yearlyRemainingElement) {

    async function loadYearlyGoal() {
        const token = localStorage.getItem('accessToken');

        if (!token) return;

        try {
            const response = await fetch(
                'https://bissanwalid.pythonanywhere.com/api/applications/stats/',
                {
                    headers: {
                        'Authorization': `Bearer ${token}`
                    }
                }
            );

            if (!response.ok) {
                throw new Error('Could not load yearly goal.');
            }

            const data = await response.json();

            const hours = data.total_hours || 0;
            const goal = 200;

            const percentage = Math.min(
                Math.round((hours / goal) * 100),
                100
            );

            const remaining = Math.max(goal - hours, 0);

            yearlyHoursElement.textContent = hours + ' hours';

            yearlyProgressElement.style.width = percentage + '%';

            yearlyRemainingElement.textContent =
                remaining + ' hours remaining • ' +
                percentage + '% complete';

        } catch (error) {
            console.error('Yearly goal error:', error);
        }
    }

    loadYearlyGoal();
}

// 33. Load Monthly Volunteer Hours

const monthlyChart = document.getElementById('monthlyChart');

if (monthlyChart) {

    async function loadMonthlyHours() {
        const token = localStorage.getItem('accessToken');

        if (!token) {
            monthlyChart.innerHTML =
                '<p class="text-muted">Please login first.</p>';
            return;
        }

        try {
            const response = await fetch(
                'https://bissanwalid.pythonanywhere.com/api/applications/participation/my/',
                {
                    headers: {
                        'Authorization': `Bearer ${token}`
                    }
                }
            );

            if (!response.ok) {
                throw new Error('Could not load monthly hours.');
            }

            const data = await response.json();

            const participations = Array.isArray(data)
                ? data
                : data.results || [];

            const monthNames = [
                'Jan', 'Feb', 'Mar', 'Apr',
                'May', 'Jun', 'Jul', 'Aug',
                'Sep', 'Oct', 'Nov', 'Dec'
            ];

            const currentYear = new Date().getFullYear();
            const monthlyTotals = Array(12).fill(0);

            participations.forEach(item => {
                if (item.verified && item.completion_date) {
                    const date = new Date(item.completion_date + 'T00:00:00');

                    if (date.getFullYear() === currentYear) {
                        monthlyTotals[date.getMonth()] +=
                            Number(item.hours_completed) || 0;
                    }
                }
            });

            const maxHours = Math.max(...monthlyTotals);

            const scale = maxHours === 0
                ? 5
                : Math.ceil(maxHours / 5) * 5;

            const step = scale / 4;

            const yAxis = [4, 3, 2, 1, 0]
                .map(value => `<span>${Math.round(step * value)}</span>`)
                .join('');

            const bars = monthlyTotals.map(hours => {
                const height = (hours / scale) * 100;

                return `
                    <div class="v-col">
                        <div class="bar"
                             style="height: ${height}%"
                             title="${hours} hours">
                        </div>
                    </div>
                `;
            }).join('');

            const labels = monthNames
                .map(month => `<span>${month}</span>`)
                .join('');

            monthlyChart.innerHTML = `
                <div class="y-axis">
                    ${yAxis}
                </div>

                <div class="chart-main">
                    <div class="chart-grid">
                        <div class="h-line" style="bottom: 100%"></div>
                        <div class="h-line" style="bottom: 75%"></div>
                        <div class="h-line" style="bottom: 50%"></div>
                        <div class="h-line" style="bottom: 25%"></div>

                        ${bars}
                    </div>

                    <div class="x-axis">
                        ${labels}
                    </div>
                </div>
            `;

        } catch (error) {
            console.error('Monthly hours error:', error);

            monthlyChart.innerHTML =
                '<p class="text-danger">Could not load monthly hours.</p>';
        }
    }

    loadMonthlyHours();
}


// 34. Load Hours by Category

const categoryPieChart = document.getElementById('categoryPieChart');
const categoryLegend = document.getElementById('categoryLegend');

if (categoryPieChart && categoryLegend) {

    async function loadHoursByCategory() {
        const token = localStorage.getItem('accessToken');

        if (!token) {
            categoryLegend.innerHTML =
                '<p class="text-muted">Please login first.</p>';
            return;
        }

        try {
            const response = await fetch(
                'https://bissanwalid.pythonanywhere.com/api/applications/participation/my/',
                {
                    headers: {
                        'Authorization': `Bearer ${token}`
                    }
                }
            );

            if (!response.ok) {
                throw new Error('Could not load category hours.');
            }

            const data = await response.json();

            const participations = Array.isArray(data)
                ? data
                : data.results || [];

            const categoryTotals = {};

            participations.forEach(item => {
                if (!item.verified) return;

                const category = item.opportunity?.category || 'Other';
                const hours = Number(item.hours_completed) || 0;

                categoryTotals[category] =
                    (categoryTotals[category] || 0) + hours;
            });

            const entries = Object.entries(categoryTotals)
                .filter(([category, hours]) => hours > 0);

            const totalHours = entries.reduce(
                (sum, [category, hours]) => sum + hours,
                0
            );

            if (totalHours === 0) {
                categoryPieChart.style.background = '#e2e8f0';
                categoryLegend.innerHTML =
                    '<p class="text-muted">No volunteer hours recorded yet.</p>';
                return;
            }

            const colors = [
                '#388e3c',
                '#1b5e20',
                '#153e5c',
                '#81c784',
                '#f59e0b',
                '#8b5cf6'
            ];

            let currentPercentage = 0;

            const gradientParts = entries.map(([category, hours], index) => {
                const percentage = (hours / totalHours) * 100;
                const start = currentPercentage;
                currentPercentage += percentage;

                return `${colors[index % colors.length]} ${start}% ${currentPercentage}%`;
            });

            categoryPieChart.style.background =
                `conic-gradient(${gradientParts.join(', ')})`;

            categoryLegend.innerHTML = '';

            entries.forEach(([category, hours], index) => {
                const item = document.createElement('div');
                item.className = 'legend-item';

                const name = document.createElement('div');
                const dot = document.createElement('span');
                dot.className = 'legend-dot';
                dot.style.backgroundColor =
                    colors[index % colors.length];

                name.appendChild(dot);
                name.appendChild(document.createTextNode(' ' + category));

                const value = document.createElement('span');
                value.textContent = hours + 'h';

                item.appendChild(name);
                item.appendChild(value);

                categoryLegend.appendChild(item);
            });

        } catch (error) {
            console.error('Category hours error:', error);

            categoryLegend.innerHTML =
                '<p class="text-danger">Could not load category hours.</p>';
        }
    }

    loadHoursByCategory();
}


// 35. Export Volunteer Hours Report

const exportHoursReportBtn = document.getElementById('exportHoursReportBtn');

if (exportHoursReportBtn) {
    exportHoursReportBtn.addEventListener('click', async () => {
        const token = localStorage.getItem('accessToken');

        if (!token) {
            alert('Please login first.');
            return;
        }

        exportHoursReportBtn.disabled = true;

        try {
            const response = await fetch(
                'https://bissanwalid.pythonanywhere.com/api/applications/hours-report/',
                {
                    method: 'GET',
                    headers: {
                        'Authorization': `Bearer ${token}`
                    }
                }
            );

            if (!response.ok) {
                throw new Error('Could not export report.');
            }

            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);

            const link = document.createElement('a');
            link.href = url;
            link.download = 'jusoor_hours_report.pdf';

            document.body.appendChild(link);
            link.click();
            link.remove();

            window.URL.revokeObjectURL(url);

        } catch (error) {
            console.error('Export report error:', error);
            alert('Could not export report. Please try again.');
        } finally {
            exportHoursReportBtn.disabled = false;
        }
    });
}



// 36. Organization Applications

const applicationsTableBody = document.getElementById('applicationsTableBody');
console.log('Organization Applications section started');

if (applicationsTableBody) {

    const searchInput = document.getElementById('searchInput');
    const statusFilter = document.getElementById('statusFilter');
    const oppFilter = document.getElementById('oppFilter');

    let organizationApplications = [];

    function escapeApplicationHTML(value) {
        return String(value ?? '').replace(/[&<>"']/g, char => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        })[char]);
    }

    function getApplicationStatus(status) {
        const statuses = {
            under_review: 'Under Review',
            accepted: 'Accepted',
            rejected: 'Rejected',
            withdrawn: 'Withdrawn'
        };

        return statuses[status] || status;
    }

    // Update Statistics Cards
    function updateApplicationStats(applications) {
        document.getElementById('totalApplicationsCount').textContent =
            applications.length;

        document.getElementById('underReviewCount').textContent =
            applications.filter(app => app.status === 'under_review').length;

        document.getElementById('acceptedCount').textContent =
            applications.filter(app => app.status === 'accepted').length;

        document.getElementById('rejectedCount').textContent =
            applications.filter(app => app.status === 'rejected').length;
    }

    function getSkillsHTML(skills) {
        let skillsList = [];

        if (Array.isArray(skills)) {
            skillsList = skills;
        } else if (typeof skills === 'string' && skills.trim()) {
            skillsList = skills.split(',');
        }

        if (!skillsList.length) {
            return '<span class="text-muted">No skills listed</span>';
        }

        return skillsList.map(skill =>
            `<span class="skill-tag">${escapeApplicationHTML(skill.trim())}</span>`
        ).join(' ');
    }

    function renderOrganizationApplications(applications) {

        if (!applications.length) {
            applicationsTableBody.innerHTML = `
                <tr>
                    <td colspan="6" style="text-align:center; padding:30px;">
                        No applications found.
                    </td>
                </tr>
            `;
            return;
        }

        applicationsTableBody.innerHTML = applications.map(application => {

            const volunteer = application.volunteer || {};
            const opportunity = application.opportunity || {};

            const name = volunteer.username || 'Unknown';
            const email = volunteer.email || '';
            const status = application.status;
            const statusText = getApplicationStatus(status);

            const statusClass = {
                under_review: 'status-under-review',
                accepted: 'status-accepted',
                rejected: 'status-rejected'
            }[status] || '';

            const appliedDate = application.applied_date
                ? new Date(application.applied_date).toLocaleDateString()
                : '-';

            let actions = '';

            if (status === 'under_review') {
                actions = `
                    <button class="action-btn btn-accept"
                        data-application-id="${application.id}"
                        data-new-status="accepted"
                        title="Accept">
                        <i class="far fa-check-circle"></i>
                    </button>

                    <button class="action-btn btn-reject"
                        data-application-id="${application.id}"
                        data-new-status="rejected"
                        title="Reject">
                        <i class="far fa-times-circle"></i>
                    </button>
                `;
            } else {
                actions = '<span class="text-muted">-</span>';
            }

            return `
                <tr style="border-bottom: 1px solid #e2e8f0;">
                    <td style="padding:15px 20px;">
                        <div style="display:flex; align-items:center;">
                            <div class="volunteer-avatar">
                                ${escapeApplicationHTML(name.charAt(0).toUpperCase())}
                            </div>
                            <div>
                                <h6 style="margin:0; color:#1e293b; font-size:0.9rem;">
                                    ${escapeApplicationHTML(name)}
                                </h6>
                                <span style="color:#94a3b8; font-size:0.8rem;">
                                    ${escapeApplicationHTML(email)}
                                </span>
                            </div>
                        </div>
                    </td>

                    <td style="padding:15px 20px;">
                        ${getSkillsHTML(volunteer.skills)}
                    </td>

                    <td style="padding:15px 20px; color:#64748b; font-size:0.85rem;">
                        ${escapeApplicationHTML(opportunity.title || '-')}
                    </td>

                    <td style="padding:15px 20px; color:#64748b; font-size:0.85rem;">
                        ${escapeApplicationHTML(appliedDate)}
                    </td>

                    <td style="padding:15px 20px;">
                        <span class="status-badge ${statusClass}">
                            ${escapeApplicationHTML(statusText)}
                        </span>
                    </td>

                    <td style="padding:15px 20px;">
                        ${actions}
                    </td>
                </tr>
            `;
        }).join('');
    }

    function updateOpportunityFilter(applications) {
        if (!oppFilter) return;

        const selectedValue = oppFilter.value;
        const titles = [...new Set(
            applications
                .map(app => app.opportunity?.title)
                .filter(Boolean)
        )];

        oppFilter.innerHTML = '<option value="All">All</option>';

        titles.forEach(title => {
            const option = document.createElement('option');
            option.value = title;
            option.textContent = title;
            oppFilter.appendChild(option);
        });

        if (titles.includes(selectedValue)) {
            oppFilter.value = selectedValue;
        }
    }

    function filterOrganizationApplications() {
    const searchTerm = searchInput?.value.toLowerCase() || '';
    const selectedStatus = statusFilter?.value || 'all';
    const selectedOpportunity = oppFilter?.value || 'All';

    const filtered = organizationApplications.filter(application => {
        const volunteer = application.volunteer || {};
        const opportunity = application.opportunity || {};

        const name = (volunteer.username || '').toLowerCase();
        const email = (volunteer.email || '').toLowerCase();
        const title = opportunity.title || '';

        const matchesSearch =
            name.includes(searchTerm) || email.includes(searchTerm);

        const matchesStatus =
            selectedStatus === 'all' ||
            application.status === selectedStatus;

        const matchesOpportunity =
            selectedOpportunity === 'All' ||
            title === selectedOpportunity;

        return matchesSearch && matchesStatus && matchesOpportunity;
    });

    renderOrganizationApplications(filtered);

    const counter = document.getElementById('applicationsCounter');
    if (counter) {
        counter.textContent =
            `Showing ${filtered.length} of ${organizationApplications.length} applications`;
    }
}

    async function loadOrganizationApplications() {
        const token = localStorage.getItem('accessToken');

        if (!token) {
            applicationsTableBody.innerHTML = `
                <tr><td colspan="6">Please login first.</td></tr>
            `;
            return;
        }

        applicationsTableBody.innerHTML = `
            <tr><td colspan="6">Loading applications...</td></tr>
        `;

        try {
            const response = await fetch(
                'https://bissanwalid.pythonanywhere.com/api/applications/received/',
                {
                    headers: {
                        'Authorization': `Bearer ${token}`
                    }
                }
            );

            if (!response.ok) {
                throw new Error('Could not load applications.');
            }

            const data = await response.json();

            organizationApplications = Array.isArray(data)
                ? data
                : data.results || [];

            updateApplicationStats(organizationApplications);
            updateOpportunityFilter(organizationApplications);
            filterOrganizationApplications();

        } catch (error) {
            console.error('Organization applications error:', error);

            applicationsTableBody.innerHTML = `
                <tr>
                    <td colspan="6" style="color:red; text-align:center; padding:20px;">
                        Could not load applications.
                    </td>
                </tr>
            `;
        }
    }

    if (searchInput) {
        searchInput.addEventListener('input', filterOrganizationApplications);
    }

    if (statusFilter) {
        statusFilter.addEventListener('change', filterOrganizationApplications);
    }

    if (oppFilter) {
        oppFilter.addEventListener('change', filterOrganizationApplications);
    }

    applicationsTableBody.addEventListener('click', async event => {
        const button = event.target.closest('[data-application-id]');

        if (!button) return;

        const applicationId = button.dataset.applicationId;
        const newStatus = button.dataset.newStatus;
        const token = localStorage.getItem('accessToken');

        const actionText = newStatus === 'accepted' ? 'accept' : 'reject';

        if (!confirm(`Are you sure you want to ${actionText} this application?`)) {
            return;
        }

        button.disabled = true;

        try {
            const response = await fetch(
                `https://bissanwalid.pythonanywhere.com/api/applications/${applicationId}/update-status/`,
                {
                    method: 'PATCH',
                    headers: {
                        'Authorization': `Bearer ${token}`,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        status: newStatus
                    })
                }
            );

            if (!response.ok) {
                throw new Error('Could not update application status.');
            }

            alert(`Application ${actionText}ed successfully.`);
            await loadOrganizationApplications();

        } catch (error) {
            console.error('Update application error:', error);
            alert('Could not update application status.');
            button.disabled = false;
        }
    });

    loadOrganizationApplications();
}

// ========== SECTION 37: Organization Opportunities ==========

const publishedTable = document.getElementById('tbody-published');

if (publishedTable) {

    const opportunityModal = document.getElementById('newOppModal');
    const openOpportunityBtn = document.getElementById('openNewOppModalBtn');
    const closeOpportunityBtn = document.getElementById('closeModalBtn');
    const cancelOpportunityBtn = document.getElementById('cancelModalBtn');
    const saveDraftBtn = document.getElementById('saveOppDraftBtn');
    const publishBtn = document.getElementById('publishOppBtn');

    const titleInput = document.getElementById('oppTitle');
    const imageInput = document.getElementById('oppImage');
    imageInput.addEventListener('change', function () {
        const nameElement = document.getElementById('selectedImageName');

        nameElement.textContent = this.files.length > 0
            ? this.files[0].name
            : 'No image selected';
    });
    const descriptionInput = document.getElementById('oppDescription');
    const categoryInput = document.getElementById('oppCategory');
    const locationInput = document.getElementById('oppLocation');
    const startDateInput = document.getElementById('oppStartDate');
    const endDateInput = document.getElementById('oppEndDate');
    const capacityInput = document.getElementById('oppCapacity');
    const hoursInput = document.getElementById('oppHours');
    const deadlineInput = document.getElementById('oppDeadline');

    const opportunityToken = localStorage.getItem('accessToken');

    let organizationOpportunities = [];
    let opportunityCategories = [];
    let editingOpportunityId = null;

    const opportunitiesAPI = 'https://bissanwalid.pythonanywhere.com/api/opportunities/';

    function escapeOpportunityHTML(value) {
        return String(value ?? '').replace(/[&<>"']/g, char => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        })[char]);
    }

    function getOpportunityStatus(opportunity) {
        if (
            opportunity.status === 'open' &&
            opportunity.end_date &&
            opportunity.end_date < new Date().toISOString().split('T')[0]
        ) {
            return 'ended';
        }

        return opportunity.status;
    }

    function getOpportunityDate(opportunity) {
        if (opportunity.end_date) {
            return `${opportunity.start_date} - ${opportunity.end_date}`;
        }

        return opportunity.start_date || '-';
    }

    function renderOpportunityRow(opportunity) {
        const category = opportunity.category?.name || 'Uncategorized';
        const applications = Number(opportunity.applications_count || 0);
        const capacity = Number(opportunity.capacity || 0);
        const percentage = capacity > 0
            ? Math.min((applications / capacity) * 100, 100)
            : 0;

        return `
            <tr style="border-bottom:1px solid #e2e8f0;">
                <td style="padding:20px;">
                    <h6 style="margin:0 0 5px;color:#1e293b;font-size:0.95rem;font-weight:600;">
                        ${escapeOpportunityHTML(opportunity.title)}
                    </h6>
                    <span style="color:#94a3b8;font-size:0.8rem;">
                        <i class="far fa-clock"></i>
                        Deadline: ${escapeOpportunityHTML(opportunity.deadline || '-')}
                    </span>
                </td>

                <td style="padding:20px;">
                    <span style="background-color:#f0fdf4;color:#166534;padding:4px 12px;border-radius:12px;font-size:0.75rem;font-weight:500;">
                        ${escapeOpportunityHTML(category)}
                    </span>
                </td>

                <td style="padding:20px;color:#64748b;font-size:0.85rem;">
                    <i class="fas fa-map-marker-alt" style="color:#22c55e;margin-right:5px;"></i>
                    ${escapeOpportunityHTML(opportunity.location)}
                </td>

                <td style="padding:20px;color:#64748b;font-size:0.85rem;">
                    <i class="far fa-calendar-alt" style="color:#22c55e;margin-right:5px;"></i>
                    ${escapeOpportunityHTML(getOpportunityDate(opportunity))}
                </td>

                <td style="padding:20px;">
                    <div style="font-size:0.85rem;font-weight:600;color:#94a3b8;margin-bottom:5px;">
                        <span style="color:#16a34a;">${applications}</span> / ${capacity}
                    </div>
                    <div style="width:100px;height:6px;background-color:#e2e8f0;border-radius:3px;overflow:hidden;">
                        <div style="width:${percentage}%;height:100%;background-color:#16a34a;border-radius:3px;"></div>
                    </div>
                </td>

                <td style="padding:20px;text-align:center;">
                    <button data-edit-opportunity="${opportunity.id}"
                        style="background:none;border:none;color:#3b82f6;cursor:pointer;margin-right:15px;font-size:1rem;">
                        <i class="fas fa-pencil-alt"></i>
                    </button>

                    <button data-delete-opportunity="${opportunity.id}"
                        style="background:none;border:none;color:#ef4444;cursor:pointer;font-size:1rem;">
                        <i class="far fa-trash-alt"></i>
                    </button>
                </td>
            </tr>
        `;
    }

    function renderOrganizationOpportunities() {
        const statuses = ['published', 'draft', 'ended', 'closed'];

        statuses.forEach(status => {
            const tbody = document.getElementById(`tbody-${status}`);
            if (!tbody) return;

            const filtered = organizationOpportunities.filter(opportunity => {
                const currentStatus = getOpportunityStatus(opportunity);

                if (status === 'published') return currentStatus === 'open';
                return currentStatus === status;
            });

            tbody.innerHTML = filtered.length
                ? filtered.map(renderOpportunityRow).join('')
                : `<tr><td colspan="6" style="text-align:center;padding:30px;color:#94a3b8;">No opportunities found.</td></tr>`;
        });

        updateOpportunityCounts();
    }

    function updateOpportunityCounts() {
        const counts = {
            published: 0,
            draft: 0,
            ended: 0,
            closed: 0
        };

        organizationOpportunities.forEach(opportunity => {
            const status = getOpportunityStatus(opportunity);

            if (status === 'open') counts.published++;
            else if (counts[status] !== undefined) counts[status]++;
        });

        document.querySelectorAll('.opp-stat-card').forEach(card => {
            const status = card.dataset.status;
            const countElement = card.querySelector('h2, h3, h4, .stat-number, .count');

            if (countElement && counts[status] !== undefined) {
                countElement.textContent = counts[status];
            }
        });

        document.querySelectorAll('.opp-tab').forEach(tab => {
            const status = tab.dataset.status;
            const badge = tab.querySelector('.badge, .count, span');

            if (badge && counts[status] !== undefined) {
                badge.textContent = counts[status];
            }
        });
    }

    async function loadOpportunityCategories() {
        const response = await fetch(`${opportunitiesAPI}categories/`, {
            headers: {
                'Authorization': `Bearer ${opportunityToken}`
            }
        });

        if (!response.ok) {
            throw new Error('Could not load categories.');
        }

        const data = await response.json();

        opportunityCategories = Array.isArray(data) ? data : data.results || [];

        categoryInput.innerHTML = '<option value="">Select a field</option>';

        opportunityCategories.forEach(category => {
            const option = document.createElement('option');
            option.value = category.id;
            option.textContent = category.name;
            categoryInput.appendChild(option);
        });
    }

    async function loadOrganizationOpportunities() {
        if (!opportunityToken) {
            alert('Please login first.');
            return;
        }

        try {
            const response = await fetch(`${opportunitiesAPI}my/`, {
                headers: {
                    'Authorization': `Bearer ${opportunityToken}`
                }
            });

            if (!response.ok) {
                throw new Error('Could not load opportunities.');
            }

            const data = await response.json();

            organizationOpportunities = Array.isArray(data)
                ? data
                : data.results || [];

            renderOrganizationOpportunities();

        } catch (error) {
            console.error('Load opportunities error:', error);
            alert('Could not load your opportunities.');
        }
    }

    function resetOpportunityForm() {
        editingOpportunityId = null;

        titleInput.value = '';
        descriptionInput.value = '';
        categoryInput.value = '';
        locationInput.value = '';
        startDateInput.value = '';
        endDateInput.value = '';
        capacityInput.value = 10;
        hoursInput.value = '';
        deadlineInput.value = '';

        opportunityModal.querySelector('h3').textContent =
            'Create New Volunteer Opportunity';

        publishBtn.textContent = 'Publish';
        saveDraftBtn.style.display = '';
    }

    function openOpportunityModal() {
        opportunityModal.style.display = 'flex';
    }

    function closeOpportunityModal() {
        opportunityModal.style.display = 'none';
        resetOpportunityForm();
    }


    let removeOpportunityImage = false;

    function fillOpportunityForm(opportunity) {
        console.log('Opportunity data:', opportunity);

        editingOpportunityId = opportunity.id;
        removeOpportunityImage = false;

        titleInput.value = opportunity.title || '';
        descriptionInput.value = opportunity.description || '';
        categoryInput.value = opportunity.category?.id || '';
        locationInput.value = opportunity.location || '';
        startDateInput.value = opportunity.start_date || '';
        endDateInput.value = opportunity.end_date || '';
        capacityInput.value = opportunity.capacity || 1;
        document.getElementById('oppTargetGroup').value = opportunity.target_group || '';
        hoursInput.value = opportunity.hours || '';
        deadlineInput.value = opportunity.deadline || '';

        const savedSkills = opportunity.required_skills || [];

        document.querySelectorAll('input[name="requiredSkills"]').forEach(skill => {
            skill.checked = savedSkills.includes(skill.value);
        });

        const currentImage = document.getElementById('currentOppImage');
        const nameElement = document.getElementById('selectedImageName');

        if (currentImage && opportunity.image) {
            currentImage.src = opportunity.image.startsWith('http')
                ? opportunity.image
                : `https://bissanwalid.pythonanywhere.com${opportunity.image}`;

            currentImage.style.display = 'block';

            if (nameElement) {
                nameElement.textContent = opportunity.image.split('/').pop();
            }

            removeImageBtn.style.display = 'inline-block';

        } else {
            if (currentImage) {
                currentImage.src = '';
                currentImage.style.display = 'none';
            }

            if (nameElement) {
                nameElement.textContent = 'No image selected';
            }

            removeImageBtn.style.display = 'none';
        }

        imageInput.value = '';

        opportunityModal.querySelector('h3').textContent =
            'Edit Volunteer Opportunity';

        openOpportunityModal();
    }

    const removeImageBtn = document.getElementById('removeOppImageBtn');

    if (removeImageBtn) {
        removeImageBtn.addEventListener('click', function () {
            removeOpportunityImage = true;

            const currentImage = document.getElementById('currentOppImage');
            const nameElement = document.getElementById('selectedImageName');

            if (currentImage) {
                currentImage.src = '';
                currentImage.style.display = 'none';
            }

            if (nameElement) {
                nameElement.textContent = 'No image selected';
            }

            removeImageBtn.style.display = 'none';
            imageInput.value = '';
        });
    }
    async function saveOpportunity(status) {
        const title = titleInput.value.trim();
        const description = descriptionInput.value.trim();
        const location = locationInput.value.trim();
        const startDate = startDateInput.value;
        const hours = Number(hoursInput.value);
        const capacity = Number(capacityInput.value);
        const targetGroup = document.getElementById('oppTargetGroup').value;

        if (!title || !description || !location || !startDate || !hours || !capacity || !targetGroup) {
            alert('Please fill in all required fields.');
            return;
        }

        if (hours < 1 || capacity < 1) {
            alert('Hours and volunteers needed must be greater than zero.');
            return;
        }

        const formData = new FormData();

        formData.append('title', title);
        formData.append('description', description);
        formData.append('category_id', categoryInput.value);
        formData.append('location', location);
        formData.append('start_date', startDate);
        formData.append('hours', hours);
        formData.append('capacity', capacity);
        formData.append('status', status);
        formData.append('target_group', targetGroup);

        const selectedSkills = Array.from(
            document.querySelectorAll('input[name="requiredSkills"]:checked')
        ).map(skill => skill.value);

        formData.append('required_skills', JSON.stringify(selectedSkills));

        if (endDateInput.value) {
            formData.append('end_date', endDateInput.value);
        }

        if (deadlineInput.value) {
            formData.append('deadline', deadlineInput.value);
        }

        if (removeOpportunityImage) {
            formData.append('remove_image', 'true');
        }

        if (imageInput && imageInput.files.length > 0) {
            formData.append('image', imageInput.files[0]);
        }

        const url = editingOpportunityId
            ? `${opportunitiesAPI}${editingOpportunityId}/`
            : opportunitiesAPI;

        try {
            const response = await fetch(url, {
                method: editingOpportunityId ? 'PATCH' : 'POST',
                headers: {
                    'Authorization': `Bearer ${opportunityToken}`
                },
                body: formData
            });

            if (!response.ok) {
                const errorData = await response.json();
                console.error('Save opportunity response:', errorData);
                console.log(JSON.stringify(errorData, null, 2));
                throw new Error('Could not save opportunity.');
            }

            alert(editingOpportunityId
                ? 'Opportunity updated successfully.'
                : 'Opportunity created successfully.');

            closeOpportunityModal();
            await loadOrganizationOpportunities();

        } catch (error) {
            console.error('Save opportunity error:', error);
            alert('Could not save opportunity. Please check the entered data.');
        }
    }
    async function deleteOpportunity(id) {
        if (!confirm('Are you sure you want to delete this opportunity?')) {
            return;
        }

        try {
            const response = await fetch(`${opportunitiesAPI}${id}/`, {
                method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${opportunityToken}`
                }
            });

            if (!response.ok) {
                throw new Error('Could not delete opportunity.');
            }

            alert('Opportunity deleted successfully.');
            await loadOrganizationOpportunities();

        } catch (error) {
            console.error('Delete opportunity error:', error);
            alert('Could not delete opportunity.');
        }
    }

    publishedTable.closest('table').addEventListener('click', event => {
        const editButton = event.target.closest('[data-edit-opportunity]');
        const deleteButton = event.target.closest('[data-delete-opportunity]');

        if (editButton) {
            const opportunity = organizationOpportunities.find(
                item => item.id == editButton.dataset.editOpportunity
            );

            if (opportunity) fillOpportunityForm(opportunity);
        }

        if (deleteButton) {
            deleteOpportunity(deleteButton.dataset.deleteOpportunity);
        }
    });

    if (openOpportunityBtn) {
        openOpportunityBtn.addEventListener('click', () => {
            resetOpportunityForm();
        });
    }

    if (closeOpportunityBtn) {
        closeOpportunityBtn.addEventListener('click', closeOpportunityModal);
    }

    if (cancelOpportunityBtn) {
        cancelOpportunityBtn.addEventListener('click', closeOpportunityModal);
    }

    if (opportunityModal) {
        opportunityModal.addEventListener('click', event => {
            if (event.target === opportunityModal) {
                closeOpportunityModal();
            }
        });
    }

    if (saveDraftBtn) {
        saveDraftBtn.addEventListener('click', () => {
            saveOpportunity('draft');
        });
    }

    if (publishBtn) {
        publishBtn.addEventListener('click', () => {
            saveOpportunity('open');
        });
    }

    loadOpportunityCategories()
        .then(loadOrganizationOpportunities)
        .catch(error => {
            console.error('Initialize opportunities error:', error);
            alert('Could not load opportunity categories.');
        });
}

// ========== ORGANIZATION DASHBOARD ==========

document.addEventListener('DOMContentLoaded', function () {
    const dashboardName = document.getElementById('organizationName');

    if (!dashboardName) return;

    async function loadOrganizationDashboard() {
        const token = localStorage.getItem('accessToken');

        if (!token) {
            console.error('Authentication token not found.');
            return;
        }

        try {
            const response = await fetch(
                'https://bissanwalid.pythonanywhere.com/api/applications/organization-dashboard/',
                {
                    method: 'GET',
                    headers: {
                        'Authorization': `Bearer ${token}`,
                        'Content-Type': 'application/json'
                    }
                }
            );

            if (!response.ok) {
                throw new Error('Could not load organization dashboard.');
            }

            const data = await response.json();


            // Update Charts
            const monthlyData = data.monthly_data;

            if (monthlyData && monthlyData.length === 5) {
                const xPositions = [40, 225, 410, 595, 780];

                // Volunteer Growth Chart
                const volunteerValues = monthlyData.map(
                    item => item.volunteers
                );


                const maxVolunteers = Math.max(
                    Math.ceil(Math.max(...volunteerValues, 1) / 4) * 4,
                    4
                );

                // Update Volunteer Chart Axis
                const axisValues = [
                    0,
                    maxVolunteers * 0.25,
                    maxVolunteers * 0.5,
                    maxVolunteers * 0.75,
                    maxVolunteers
                ];

                axisValues.forEach((value, index) => {
                    const axisLabel = document.getElementById(
                        `volunteerAxis${index}`
                    );

                    if (axisLabel) {
                        axisLabel.textContent = Math.round(value);
                    }
                });


                const volunteerYPositions = volunteerValues.map(
                    value => 220 - (value / maxVolunteers) * 200
                );

                const volunteerPath = document.getElementById(
                    'volunteerGrowthPath'
                );

                if (volunteerPath) {
                    let path = `M ${xPositions[0]} ${volunteerYPositions[0]}`;

                    for (let i = 1; i < 5; i++) {
                        path += ` L ${xPositions[i]} ${volunteerYPositions[i]}`;
                    }

                    volunteerPath.setAttribute('d', path);
                }

                const maxApplications = Math.max(
                    Math.ceil(Math.max(
                        ...monthlyData.map(item => item.applications),
                        1
                    ) / 4) * 4,
                    4
                );

                // Update Applications Axis
                const applicationAxisValues = [
                    0,
                    maxApplications * 0.25,
                    maxApplications * 0.5,
                    maxApplications * 0.75,
                    maxApplications
                ];

                applicationAxisValues.forEach((value, index) => {
                    const axisLabel = document.getElementById(
                        `applicationAxis${index}`
                    );

                    if (axisLabel) {
                        axisLabel.textContent = Math.round(value);
                    }
                });

                monthlyData.forEach((item, index) => {
                    const point = document.getElementById(
                        `volunteerPoint${index}`
                    );

                    if (point) {
                        point.setAttribute('cy', volunteerYPositions[index]);
                    }

                    const volunteerMonth = document.getElementById(
                        `volunteerMonth${index}`
                    );

                    if (volunteerMonth) {
                        volunteerMonth.textContent = item.month;
                    }

                    const bar = document.getElementById(
                        `applicationBar${index}`
                    );

                    const applicationMonth = document.getElementById(
                        `applicationMonth${index}`
                    );

                    if (applicationMonth) {
                        applicationMonth.textContent = item.month;
                    }

                    if (bar) {
                        bar.style.height =
                            `${(item.applications / maxApplications) * 100}%`;
                    }
                });
            }


            dashboardName.textContent = data.organization_name;

            document.getElementById('activeOpportunities').textContent =
                data.stats.active_opportunities;

            document.getElementById('totalApplications').textContent =
                data.stats.total_applications;

            document.getElementById('activeVolunteers').textContent =
                data.stats.active_volunteers;

            document.getElementById('hoursContributed').textContent =
                data.stats.hours_contributed.toLocaleString();

            // Recent Opportunities
            const opportunitiesList = document.getElementById(
                'recentOpportunitiesList'
            );

            function escapeDashboardHTML(value) {
                return String(value ?? '').replace(/[&<>"']/g, char => ({
                    '&': '&amp;',
                    '<': '&lt;',
                    '>': '&gt;',
                    '"': '&quot;',
                    "'": '&#039;'
                })[char]);
            }

            function formatDashboardDate(value) {
                if (!value) return 'Date not set';

                const date = new Date(value);

                if (isNaN(date.getTime())) return 'Date not set';

                return date.toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric'
                });
            }

            if (opportunitiesList) {
                const opportunities = data.recent_opportunities || [];

                if (opportunities.length === 0) {
                    opportunitiesList.innerHTML =
                        '<p class="text-muted">No opportunities found.</p>';
                } else {
                    opportunitiesList.innerHTML = opportunities.map(item => {
                        const status = item.status || 'unknown';

                        return `
                            <div class="org-list-item" style="
                                background-color: #f8fafc;
                                border-radius: 8px;
                                padding: 15px;
                                margin-bottom: 12px;
                                display: flex;
                                justify-content: space-between;
                                align-items: center;
                            ">
                                <div>
                                    <div class="mb-2">
                                        <span class="badge badge-green">
                                            ${escapeDashboardHTML(item.category__name || 'General')}
                                        </span>
                                        <span class="badge badge-green" style="
                                            background-color: ${status === 'open' ? '#166534' : '#64748b'};
                                            color: white;
                                        ">
                                            ${escapeDashboardHTML(status)}
                                        </span>
                                    </div>

                                    <h6 class="mb-1 text-dark" style="font-size: 0.9rem">
                                        ${escapeDashboardHTML(item.title)}
                                    </h6>

                                    <p class="text-xs text-muted mb-0">
                                        ${formatDashboardDate(item.start_date)}
                                        <span class="ml-2">
                                            ${item.applications_count || 0}/${item.capacity ?? 0} volunteers
                                        </span>
                                    </p>
                                </div>
                            </div>
                        `;
                    }).join('');
                }
            }

            // Recent Applications
            const applicationsList = document.getElementById(
                'recentApplicationsList'
            );

            if (applicationsList) {
                const applications = data.recent_applications || [];

                if (applications.length === 0) {
                    applicationsList.innerHTML =
                        '<p class="text-muted">No applications found.</p>';
                } else {
                    applicationsList.innerHTML = applications.map(item => {
                        const volunteerName =
                            item.volunteer?.username || 'Unknown Volunteer';

                        const opportunityTitle =
                            item.opportunity?.title || 'Unknown Opportunity';

                        const statusLabels = {
                            under_review: 'Under Review',
                            accepted: 'Accepted',
                            rejected: 'Rejected',
                            withdrawn: 'Withdrawn'
                        };

                        const statusColors = {
                            under_review: '#0f766e',
                            accepted: '#16a34a',
                            rejected: '#dc2626',
                            withdrawn: '#64748b'
                        };

                        const status = item.status || 'unknown';

                        return `
                            <div class="org-list-item" style="
                                background-color: #f8fafc;
                                border-radius: 8px;
                                padding: 15px;
                                margin-bottom: 12px;
                                display: flex;
                                justify-content: space-between;
                                align-items: center;
                            ">
                                <div>
                                    <h6 class="mb-1 text-dark" style="font-size: 0.9rem">
                                        ${escapeDashboardHTML(volunteerName)}
                                    </h6>

                                    <p class="text-xs text-muted mb-1">
                                        ${escapeDashboardHTML(opportunityTitle)}
                                    </p>

                                    <p class="text-xs text-muted mb-0">
                                        Applied: ${formatDashboardDate(item.applied_date)}
                                    </p>
                                </div>

                                <span class="text-xs" style="
                                    color: ${statusColors[status] || '#64748b'};
                                ">
                                    ${escapeDashboardHTML(statusLabels[status] || status)}
                                </span>
                            </div>
                        `;
                    }).join('');
                }
            }


        } catch (error) {
            console.error('Organization Dashboard Error:', error);
        }
    }

    loadOrganizationDashboard();
});

// ========== ORGANIZATION VOLUNTEERS ==========

document.addEventListener('DOMContentLoaded', function () {
    const volunteersTableBody = document.getElementById(
        'volunteersTableBody'
    );

    if (!volunteersTableBody) return;

    const volunteerSearchInput = document.getElementById('volunteerSearchInput');

    if (volunteerSearchInput) {
        volunteerSearchInput.addEventListener('input', function () {
            const searchValue = this.value.toLowerCase().trim();
            const rows = volunteersTableBody.querySelectorAll('.volunteer-row');

            rows.forEach(row => {
                const rowText = row.textContent.toLowerCase();
                row.style.display = rowText.includes(searchValue) ? '' : 'none';
            });
        });
    }

    async function loadOrganizationVolunteers() {
        const token = localStorage.getItem('accessToken');

        if (!token) {
            console.error('Authentication token not found.');
            return;
        }

        try {
            const response = await fetch(
                'https://bissanwalid.pythonanywhere.com/api/applications/organization-volunteers/',
                {
                    method: 'GET',
                    headers: {
                        'Authorization': `Bearer ${token}`,
                        'Content-Type': 'application/json'
                    }
                }
            );

            if (!response.ok) {
                throw new Error('Could not load volunteers.');
            }

            const volunteers = await response.json();

            // Update Volunteer Statistics
            const totalVolunteers = document.getElementById('totalVolunteersCount');
            const totalHours = document.getElementById('totalVolunteerHours');

            if (totalVolunteers) {
                totalVolunteers.textContent = volunteers.length;
            }

            if (totalHours) {
                const hours = volunteers.reduce(
                    (total, volunteer) => total + (volunteer.total_hours || 0),
                    0
                );

                totalHours.textContent = `${hours} hrs`;
            }

            function escapeVolunteerHTML(value) {
                return String(value ?? '').replace(/[&<>"']/g, char => ({
                    '&': '&amp;',
                    '<': '&lt;',
                    '>': '&gt;',
                    '"': '&quot;',
                    "'": '&#039;'
                })[char]);
            }

            if (volunteers.length === 0) {
                volunteersTableBody.innerHTML = `
                    <tr>
                        <td colspan="6" style="padding: 25px; text-align: center; color: #64748b;">
                            No volunteers found.
                        </td>
                    </tr>
                `;
                return;
            }

            volunteersTableBody.innerHTML = volunteers.map(volunteer => {
                const name = volunteer.username || 'Unknown';
                const email = volunteer.email || 'No email';
                const phone = volunteer.phone || 'No phone';
                const opportunities = volunteer.opportunities || [];
                const hours = volunteer.total_hours || 0;

                return `
                    <tr class="volunteer-row" style="border-bottom: 1px solid #e2e8f0">
                        <td style="padding: 15px 20px">
                            <div style="display: flex; align-items: center">
                                <div class="volunteer-avatar">
                                    ${escapeVolunteerHTML(name.charAt(0).toUpperCase())}
                                </div>
                                <h6 style="margin: 0; color: #1e293b; font-size: 0.9rem; font-weight: 600;">
                                    ${escapeVolunteerHTML(name)}
                                </h6>
                            </div>
                        </td>

                        <td style="padding: 15px 20px; color: #64748b; font-size: 0.8rem;">
                            <div>
                                <i class="far fa-envelope"></i>
                                ${escapeVolunteerHTML(email)}
                            </div>
                            <div>
                                <i class="fas fa-phone-alt" style="font-size: 0.7rem"></i>
                                ${escapeVolunteerHTML(phone)}
                            </div>
                        </td>

                        <td style="padding: 15px 20px; text-align: center; font-weight: 600; color: #1e293b;">
                            ${opportunities.length}
                        </td>

                        <td style="padding: 15px 20px; color: #16a34a; font-weight: 600;">
                            ${hours}
                            <span style="font-weight: normal; color: #94a3b8; font-size: 0.8rem;">hrs</span>
                        </td>

                        <td style="padding: 15px 20px; color: #64748b;">
                            —
                        </td>

                        <td style="padding: 15px 20px; color: #64748b;">
                            —
                        </td>
                    </tr>
                `;
            }).join('');

        } catch (error) {
            console.error('Organization Volunteers Error:', error);

            volunteersTableBody.innerHTML = `
                <tr>
                    <td colspan="6" style="padding: 25px; text-align: center; color: #dc2626;">
                        Could not load volunteers.
                    </td>
                </tr>
            `;
        }
    }

    loadOrganizationVolunteers();
});

// ========== ORGANIZATION HOURS LOG ==========

document.addEventListener('DOMContentLoaded', function () {
    const hoursLogTableBody = document.getElementById('hoursLogTableBody');
    const hoursLogTotal = document.getElementById('hoursLogTotal');

    if (!hoursLogTableBody) return;

    async function loadOrganizationHoursLog() {
        const token = localStorage.getItem('accessToken');

        if (!token) return;

        try {
            const response = await fetch(
                'https://bissanwalid.pythonanywhere.com/api/applications/organization-hours-log/',
                {
                    method: 'GET',
                    headers: {
                        'Authorization': `Bearer ${token}`,
                        'Content-Type': 'application/json'
                    }
                }
            );

            if (!response.ok) {
                throw new Error('Could not load hours log.');
            }

            const data = await response.json();

            hoursLogTotal.textContent = data.total_hours || 0;

            if (!data.records || data.records.length === 0) {
                hoursLogTableBody.innerHTML = `
                    <tr>
                        <td colspan="4" style="padding: 25px; text-align: center; color: #64748b;">
                            No hours records found.
                        </td>
                    </tr>
                `;
                return;
            }

            function escapeHoursHTML(value) {
                return String(value ?? '').replace(/[&<>"']/g, char => ({
                    '&': '&amp;',
                    '<': '&lt;',
                    '>': '&gt;',
                    '"': '&quot;',
                    "'": '&#039;'
                })[char]);
            }

            hoursLogTableBody.innerHTML = data.records.map(record => {
                const name = record.volunteer || 'Unknown';
                const initial = name.charAt(0).toUpperCase();

                return `
                    <tr style="border-bottom: 1px solid #e2e8f0">
                        <td style="padding: 15px 20px">
                            <div style="display: flex; align-items: center">
                                <div class="volunteer-avatar" style="
                                    width: 24px;
                                    height: 24px;
                                    font-size: 0.6rem;
                                    margin-right: 8px;
                                ">
                                    ${escapeHoursHTML(initial)}
                                </div>
                                <h6 style="
                                    margin: 0;
                                    color: #1e293b;
                                    font-size: 0.85rem;
                                    font-weight: 600;
                                ">
                                    ${escapeHoursHTML(name)}
                                </h6>
                            </div>
                        </td>

                        <td style="padding: 15px 20px; color: #64748b; font-size: 0.85rem;">
                            ${escapeHoursHTML(record.opportunity)}
                        </td>

                        <td style="padding: 15px 20px; color: #64748b; font-size: 0.85rem;">
                            ${escapeHoursHTML(record.date || '—')}
                        </td>

                        <td style="padding: 15px 20px; color: #16a34a; font-weight: 600">
                            <i class="far fa-clock" style="margin-right: 5px"></i>
                            ${Number(record.hours) || 0} hrs
                        </td>
                    </tr>
                `;
            }).join('');

        } catch (error) {
            console.error('Organization Hours Log Error:', error);

            hoursLogTableBody.innerHTML = `
                <tr>
                    <td colspan="4" style="padding: 25px; text-align: center; color: #dc2626;">
                        Could not load hours records.
                    </td>
                </tr>
            `;
        }
    }

    loadOrganizationHoursLog();
});

// ========== ORGANIZATION ATTENDANCE ==========

document.addEventListener('DOMContentLoaded', function () {
    const attendanceTableBody = document.getElementById('attendanceTableBody');

    if (!attendanceTableBody) return;

    const attendanceRecordsCount = document.getElementById('attendanceRecordsCount');
    const averageAttendance = document.getElementById('averageAttendance');

    async function loadOrganizationAttendance() {
        const token = localStorage.getItem('accessToken');

        if (!token) return;

        try {
            const response = await fetch(
                'https://bissanwalid.pythonanywhere.com/api/applications/organization-attendance/',
                {
                    method: 'GET',
                    headers: {
                        'Authorization': `Bearer ${token}`,
                        'Content-Type': 'application/json'
                    }
                }
            );

            if (!response.ok) {
                throw new Error('Could not load attendance records.');
            }

            const data = await response.json();

            if (attendanceRecordsCount) {
                attendanceRecordsCount.textContent =
                    `${data.total_records} records`;
            }

            if (averageAttendance) {
                averageAttendance.textContent =
                    `${data.attendance_percentage}%`;
            }

            if (!data.records || data.records.length === 0) {
                attendanceTableBody.innerHTML = `
                    <tr>
                        <td colspan="4" style="padding: 25px; text-align: center; color: #64748b;">
                            No attendance records found.
                        </td>
                    </tr>
                `;
                return;
            }

            function escapeAttendanceHTML(value) {
                return String(value ?? '').replace(/[&<>"']/g, char => ({
                    '&': '&amp;',
                    '<': '&lt;',
                    '>': '&gt;',
                    '"': '&quot;',
                    "'": '&#039;'
                })[char]);
            }

            attendanceTableBody.innerHTML = data.records.map(record => {
                const statusText = record.status === 'present'
                    ? 'Present'
                    : 'Absent';

                const statusColor = record.status === 'present'
                    ? '#16a34a'
                    : '#dc2626';

                const statusBackground = record.status === 'present'
                    ? '#f0fdf4'
                    : '#fef2f2';

                return `
                    <tr style="border-bottom: 1px solid #e2e8f0">
                        <td style="padding: 15px 20px; color: #64748b;">
                            ${escapeAttendanceHTML(record.date)}
                        </td>

                        <td style="padding: 15px 20px; color: #1e293b;">
                            ${escapeAttendanceHTML(record.opportunity_title)}
                        </td>

                        <td style="padding: 15px 20px; color: #1e293b;">
                            ${escapeAttendanceHTML(record.volunteer_name)}
                        </td>

                        <td style="padding: 15px 20px;">
                            <span style="
                                color: ${statusColor};
                                background: ${statusBackground};
                                padding: 5px 10px;
                                border-radius: 20px;
                                font-size: 0.8rem;
                                font-weight: 600;
                            ">
                                ${statusText}
                            </span>
                        </td>
                    </tr>
                `;
            }).join('');

        } catch (error) {
            console.error('Organization Attendance Error:', error);

            attendanceTableBody.innerHTML = `
                <tr>
                    <td colspan="4" style="padding: 25px; text-align: center; color: #dc2626;">
                        Could not load attendance records.
                    </td>
                </tr>
            `;
        }
    }

    loadOrganizationAttendance();
});

// ========== ATTENDANCE MODAL ==========

document.addEventListener('DOMContentLoaded', function () {
    const markAttendanceBtn = document.getElementById('markAttendanceBtn');
    const attendanceModal = document.getElementById('attendanceModal');
    const closeAttendanceModal = document.getElementById('closeAttendanceModal');
    const attendanceVolunteer = document.getElementById('attendanceVolunteer');
    const attendanceOpportunity = document.getElementById('attendanceOpportunity');
    const attendanceDate = document.getElementById('attendanceDate');
    const attendanceStatus = document.getElementById('attendanceStatus');
    const attendanceForm = document.getElementById('attendanceForm');
    const attendanceFormMessage = document.getElementById('attendanceFormMessage');

    if (!markAttendanceBtn || !attendanceModal || !attendanceForm) return;

    const token = localStorage.getItem('accessToken');

    async function loadAttendanceOptions() {
        try {
            const response = await fetch(
                'https://bissanwalid.pythonanywhere.com/api/applications/organization-volunteers/',
                {
                    headers: {
                        'Authorization': `Bearer ${token}`
                    }
                }
            );

            if (!response.ok) {
                throw new Error('Could not load volunteers.');
            }

            const volunteers = await response.json();

            attendanceVolunteer.innerHTML =
                '<option value="">Select Volunteer</option>';

            const opportunitiesMap = new Map();

            volunteers.forEach(volunteer => {
                const option = document.createElement('option');
                option.value = volunteer.id;
                option.textContent = volunteer.username;
                attendanceVolunteer.appendChild(option);

                (volunteer.opportunities || []).forEach(opportunity => {
                    opportunitiesMap.set(opportunity.id, opportunity.title);
                });
            });

            attendanceOpportunity.innerHTML =
                '<option value="">Select Opportunity</option>';

            opportunitiesMap.forEach((title, id) => {
                const option = document.createElement('option');
                option.value = id;
                option.textContent = title;
                attendanceOpportunity.appendChild(option);
            });

        } catch (error) {
            console.error('Attendance Options Error:', error);
        }
    }

    markAttendanceBtn.addEventListener('click', async function () {
        await loadAttendanceOptions();

        attendanceDate.value = new Date().toISOString().split('T')[0];
        attendanceFormMessage.textContent = '';
        attendanceModal.style.display = 'flex';
    });

    closeAttendanceModal.addEventListener('click', function () {
        attendanceModal.style.display = 'none';
    });

    attendanceModal.addEventListener('click', function (event) {
        if (event.target === attendanceModal) {
            attendanceModal.style.display = 'none';
        }
    });

    attendanceForm.addEventListener('submit', async function (event) {
        event.preventDefault();

        attendanceFormMessage.textContent = 'Saving...';
        attendanceFormMessage.style.color = '#64748b';

        try {
            const response = await fetch(
                'https://bissanwalid.pythonanywhere.com/api/applications/organization-attendance/',
                {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${token}`,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        volunteer: Number(attendanceVolunteer.value),
                        opportunity: Number(attendanceOpportunity.value),
                        date: attendanceDate.value,
                        status: attendanceStatus.value
                    })
                }
            );

            const data = await response.json();

            if (!response.ok) {
                const errorMessage = Object.values(data)
                    .flat()
                    .join(' ');

                throw new Error(errorMessage || 'Could not save attendance.');
            }

            attendanceFormMessage.textContent = 'Attendance saved successfully!';
            attendanceFormMessage.style.color = '#16a34a';

            attendanceForm.reset();

            setTimeout(function () {
                attendanceModal.style.display = 'none';
                attendanceFormMessage.textContent = '';
                window.location.reload();
            }, 1000);

        } catch (error) {
            attendanceFormMessage.textContent = error.message;
            attendanceFormMessage.style.color = '#dc2626';
            console.error('Save Attendance Error:', error);
        }
    });
});

// ========== ORGANIZATION VOLUNTEER RATINGS ==========

document.addEventListener('DOMContentLoaded', function () {
    const ratingsTableBody = document.getElementById('ratingsTableBody');

    if (!ratingsTableBody) return;

    const token = localStorage.getItem('accessToken');

    let volunteersData = [];
    let ratingsData = [];

    function escapeRatingText(value) {
        return String(value ?? '').replace(/[&<>"']/g, function (char) {
            return {
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#039;'
            }[char];
        });
    }

    async function loadOrganizationRatings() {
        try {
            const [volunteersResponse, ratingsResponse] = await Promise.all([
                fetch('https://bissanwalid.pythonanywhere.com/api/applications/organization-volunteers/', {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }),
                fetch('https://bissanwalid.pythonanywhere.com/api/applications/organization-volunteer-ratings/', {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                })
            ]);

            if (!volunteersResponse.ok || !ratingsResponse.ok) {
                throw new Error('Failed to load ratings data');
            }

            volunteersData = await volunteersResponse.json();

            const ratingsResult = await ratingsResponse.json();
            ratingsData = ratingsResult.ratings || [];

            renderRatingsTable();

        } catch (error) {
            console.error('Error loading volunteer ratings:', error);

            ratingsTableBody.innerHTML = `
                <tr>
                    <td colspan="5" style="padding: 25px; text-align: center; color: #ef4444;">
                        Failed to load ratings.
                    </td>
                </tr>
            `;
        }
    }

    function getVolunteerRating(volunteerId, opportunityId) {
        return ratingsData.find(rating =>
            rating.volunteer === Number(volunteerId) &&
            rating.opportunity === Number(opportunityId)
        );
    }

    function renderRatingControls(volunteer, opportunityId) {
        const existingRating = opportunityId
            ? getVolunteerRating(volunteer.id, opportunityId)
            : null;

        const currentRating = existingRating ? existingRating.rating : 0;

        let stars = '';

        for (let i = 1; i <= 5; i++) {
            const active = i <= currentRating;

            stars += `
                <button
                    type="button"
                    class="rating-star-btn"
                    data-rating="${i}"
                    ${existingRating || !opportunityId ? 'disabled' : ''}
                    style="border: none; background: none; cursor: ${existingRating || !opportunityId ? 'default' : 'pointer'}; color: ${active ? '#f59e0b' : '#cbd5e1'}; font-size: 18px; padding: 2px;"
                >
                    <i class="fas fa-star"></i>
                </button>
            `;
        }

        return `
            <div class="rating-controls">
                <div class="rating-stars-container">${stars}</div>

                <div style="font-size: 12px; color: #64748b; margin-top: 5px;">
                    ${existingRating
                ? 'Already rated'
                : opportunityId
                    ? 'Select stars, then save'
                    : 'No opportunity available'
            }
                </div>

                ${opportunityId && !existingRating
                ? `<button type="button" class="save-volunteer-rating" style="margin-top: 8px; padding: 6px 12px; border: none; border-radius: 5px; background: #0f172a; color: white; cursor: pointer;">
                            Save Rating
                           </button>`
                : ''
            }
            </div>
        `;
    }

    function renderRatingsTable() {
        if (!volunteersData.length) {
            ratingsTableBody.innerHTML = `
                <tr>
                    <td colspan="5" style="padding: 25px; text-align: center; color: #64748b;">
                        No accepted volunteers found.
                    </td>
                </tr>
            `;
            return;
        }

        ratingsTableBody.innerHTML = volunteersData.map(volunteer => {
            const opportunities = volunteer.opportunities || [];

            const volunteerRatings = ratingsData.filter(rating =>
                rating.volunteer === Number(volunteer.id)
            );

            const averageRating = volunteerRatings.length
                ? (
                    volunteerRatings.reduce((sum, rating) => sum + rating.rating, 0) /
                    volunteerRatings.length
                ).toFixed(1)
                : '—';

            const opportunityOptions = opportunities.map(opportunity => `
                <option value="${opportunity.id}">
                    ${escapeRatingText(opportunity.title)}
                </option>
            `).join('');

            const firstOpportunityId = opportunities.length
                ? opportunities[0].id
                : '';

            return `
                <tr data-volunteer-id="${volunteer.id}">
                    <td>
                        <strong>${escapeRatingText(volunteer.username)}</strong>
                        <br>
                        <small>${escapeRatingText(volunteer.email || '')}</small>
                    </td>

                    <td>
                        ${opportunities.length}
                    </td>

                    <td>
                        ${volunteer.total_hours || 0}
                    </td>

                    <td>
                        <strong>${averageRating}</strong>
                        ${averageRating !== '—' ? '<i class="fas fa-star" style="color: #f59e0b;"></i>' : ''}
                    </td>

                    <td>
                        ${opportunities.length
                    ? `
                                    <select class="rating-opportunity-select" style="padding: 6px; margin-bottom: 8px; max-width: 180px;">
                                        ${opportunityOptions}
                                    </select>

                                    <div class="rating-control-area">
                                        ${renderRatingControls(volunteer, firstOpportunityId)}
                                    </div>
                                `
                    : '<span style="color: #64748b;">No opportunities</span>'
                }
                    </td>
                </tr>
            `;
        }).join('');
    }

    ratingsTableBody.addEventListener('change', function (event) {
        if (!event.target.classList.contains('rating-opportunity-select')) return;

        const row = event.target.closest('tr');
        const volunteerId = Number(row.dataset.volunteerId);
        const opportunityId = Number(event.target.value);

        const volunteer = volunteersData.find(item =>
            Number(item.id) === volunteerId
        );

        row.querySelector('.rating-control-area').innerHTML =
            renderRatingControls(volunteer, opportunityId);
    });

    ratingsTableBody.addEventListener('click', async function (event) {
        const starButton = event.target.closest('.rating-star-btn');

        if (starButton && !starButton.disabled) {
            const row = starButton.closest('tr');
            const selectedRating = Number(starButton.dataset.rating);

            row.dataset.selectedRating = selectedRating;

            row.querySelectorAll('.rating-star-btn').forEach(button => {
                const active = Number(button.dataset.rating) <= selectedRating;

                button.style.color = active ? '#f59e0b' : '#cbd5e1';
            });

            return;
        }

        const saveButton = event.target.closest('.save-volunteer-rating');

        if (!saveButton) return;

        const row = saveButton.closest('tr');
        const volunteerId = Number(row.dataset.volunteerId);
        const opportunityId = Number(
            row.querySelector('.rating-opportunity-select').value
        );
        const rating = Number(row.dataset.selectedRating);

        if (!rating || rating < 1 || rating > 5) {
            alert('Please select a rating from 1 to 5 stars.');
            return;
        }

        saveButton.disabled = true;
        saveButton.textContent = 'Saving...';

        try {
            const response = await fetch(
                'https://bissanwalid.pythonanywhere.com/api/applications/organization-volunteer-ratings/',
                {
                    method: 'POST',
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        volunteer: volunteerId,
                        opportunity: opportunityId,
                        rating: rating
                    })
                }
            );

            const result = await response.json();

            if (!response.ok) {
                throw new Error(
                    result.error || 'Failed to save rating'
                );
            }

            alert('Rating saved successfully!');
            await loadOrganizationRatings();

        } catch (error) {
            alert(error.message);
            saveButton.disabled = false;
            saveButton.textContent = 'Save Rating';
        }
    });

    loadOrganizationRatings();
});

// Section 38: Organization QR Attendance

document.addEventListener('DOMContentLoaded', function () {
    const opportunitySelect = document.getElementById('attendanceOpportunity');
    const generateButton = document.getElementById('generateAttendanceQR');
    const qrResult = document.getElementById('attendanceQRResult');
    const qrContainer = document.getElementById('attendanceQRCode');
    const qrTitle = document.getElementById('attendanceQRTitle');

    if (!opportunitySelect || !generateButton) return;

    const accessToken = localStorage.getItem('accessToken');

    async function loadAttendanceOpportunities() {
        try {
            const response = await fetch(
                'https://bissanwalid.pythonanywhere.com/api/opportunities/my/',
                {
                    headers: {
                        Authorization: `Bearer ${accessToken}`
                    }
                }
            );

            if (!response.ok) {
                throw new Error('Failed to load opportunities');
            }

            const data = await response.json();

            const opportunities = Array.isArray(data)
                ? data
                : data.results || data.opportunities || [];

            opportunitySelect.innerHTML =
                '<option value="">Select an opportunity</option>';

            opportunities.forEach(opportunity => {
                const option = document.createElement('option');
                option.value = opportunity.id;
                option.textContent = opportunity.title;
                opportunitySelect.appendChild(option);
            });

        } catch (error) {
            console.error(error);
            alert('Failed to load opportunities.');
        }
    }

    generateButton.addEventListener('click', async function () {
        const opportunityId = opportunitySelect.value;

        if (!opportunityId) {
            alert('Please select an opportunity first.');
            return;
        }

        generateButton.disabled = true;
        generateButton.textContent = 'Generating...';

        try {
            const response = await fetch(
                'https://bissanwalid.pythonanywhere.com/api/applications/attendance/qr/generate/',
                {
                    method: 'POST',
                    headers: {
                        Authorization: `Bearer ${accessToken}`,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        opportunity_id: opportunityId
                    })
                }
            );

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.error || 'Failed to generate QR code');
            }

            qrContainer.innerHTML = '';

            new QRCode(qrContainer, {
                text: result.token,
                width: 220,
                height: 220
            });

            qrTitle.textContent = result.opportunity_title;
            qrResult.style.display = 'block';

        } catch (error) {
            alert(error.message);
        } finally {
            generateButton.disabled = false;
            generateButton.innerHTML =
                '<i class="fas fa-qrcode"></i> Generate QR Code';
        }
    });

    async function loadAttendanceRecords() {
        const recordsBody = document.getElementById('attendanceRecordsBody');

        if (!recordsBody) return;

        try {
            const response = await fetch(
                'https://bissanwalid.pythonanywhere.com/api/applications/organization-attendance/',
                {
                    headers: {
                        Authorization: `Bearer ${accessToken}`
                    }
                }
            );

            if (!response.ok) {
                throw new Error('Failed to load attendance records');
            }

            const data = await response.json();
            const records = data.records || [];

            if (records.length === 0) {
                recordsBody.innerHTML = `
                    <tr>
                        <td colspan="4" style="text-align: center;">
                            No attendance records found.
                        </td>
                    </tr>
                `;
                return;
            }

            recordsBody.innerHTML = records.map(record => `
                <tr>
                    <td>${record.volunteer_name || '—'}</td>
                    <td>${record.opportunity_title || '—'}</td>
                    <td>${record.date || '—'}</td>
                    <td>${record.status || '—'}</td>
                </tr>
            `).join('');

        } catch (error) {
            console.error(error);

            recordsBody.innerHTML = `
                <tr>
                    <td colspan="4" style="text-align: center;">
                        Failed to load attendance records.
                    </td>
                </tr>
            `;
        }
    }

    loadAttendanceRecords();
    loadAttendanceOpportunities();


    const recordHoursForm = document.getElementById('recordHoursForm');

    if (recordHoursForm) {
        recordHoursForm.addEventListener('submit', async function (e) {
            e.preventDefault();

            const message = document.getElementById('hoursMessage');
            message.textContent = 'Saving...';

            const data = {
                volunteer: Number(document.getElementById('hoursVolunteer').value),
                opportunity: Number(document.getElementById('hoursOpportunity').value),
                completion_date: document.getElementById('hoursDate').value,
                hours_completed: Number(document.getElementById('hoursCompleted').value)
            };

            try {
                const response = await fetch(
                    'https://bissanwalid.pythonanywhere.com/api/applications/participation/',
                    {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'Authorization': `Bearer ${accessToken}`
                        },
                        body: JSON.stringify(data)
                    }
                );

                const result = await response.json();

                if (!response.ok) {
                    throw new Error(
                        result.error || JSON.stringify(result)
                    );
                }

                message.textContent = 'Volunteer hours saved successfully!';
                message.style.color = 'green';
                recordHoursForm.reset();

            } catch (error) {
                console.error(error);
                message.textContent = error.message;
                message.style.color = 'red';
            }
        });
    }

});

// Section 39: Volunteer QR Attendance Scanner

document.addEventListener('DOMContentLoaded', function () {
    const startButton = document.getElementById('startAttendanceScanner');
    const scannerElement = document.getElementById('attendanceScanner');
    const messageElement = document.getElementById('attendanceScanMessage');

    if (!startButton || !scannerElement) return;

    let html5QrCode = null;
    let isProcessing = false;

    startButton.addEventListener('click', async function () {
        const accessToken = localStorage.getItem('accessToken');

        if (!accessToken) {
            messageElement.textContent = 'Please log in first.';
            return;
        }

        if (typeof Html5Qrcode === 'undefined') {
            messageElement.textContent = 'QR scanner library could not be loaded.';
            return;
        }

        startButton.disabled = true;
        messageElement.textContent = 'Starting camera...';

        try {
            html5QrCode = new Html5Qrcode('attendanceScanner');

            await html5QrCode.start(
                { facingMode: 'environment' },
                {
                    fps: 10,
                    qrbox: { width: 250, height: 250 }
                },
                async function (decodedText) {
                    if (isProcessing) return;

                    isProcessing = true;
                    messageElement.textContent = 'Verifying QR code...';

                    try {
                        await html5QrCode.stop();

                        const response = await fetch(
                            'https://bissanwalid.pythonanywhere.com/api/applications/attendance/qr/scan/',
                            {
                                method: 'POST',
                                headers: {
                                    Authorization: `Bearer ${accessToken}`,
                                    'Content-Type': 'application/json'
                                },
                                body: JSON.stringify({
                                    token: decodedText
                                })
                            }
                        );

                        const result = await response.json();

                        if (!response.ok) {
                            throw new Error(
                                result.error || 'Failed to record attendance'
                            );
                        }

                        messageElement.textContent = result.message;
                        messageElement.style.color = '#166534';

                    } catch (error) {
                        messageElement.textContent = error.message;
                        messageElement.style.color = '#dc2626';
                    } finally {
                        startButton.disabled = false;
                        startButton.innerHTML =
                            '<i class="fas fa-camera"></i> Scan Again';
                        isProcessing = false;
                    }
                }
            );

            messageElement.textContent = 'Camera is ready. Scan the QR code.';
            startButton.textContent = 'Scanner Active';

        } catch (error) {
            console.error(error);
            messageElement.textContent =
                'Could not start camera. Please allow camera access.';
            startButton.disabled = false;
        }
    });
});


// Update Navbar Based on Login Status
document.addEventListener('DOMContentLoaded', function () {
    const currentUser = JSON.parse(
        localStorage.getItem('currentUser') || 'null'
    );

    const navButtons = document.querySelector('.nav-buttons');

    if (!navButtons || !currentUser) return;

    navButtons.innerHTML = `
        <span class="btn-text">
            ${currentUser.first_name || currentUser.username}
        </span>
        <a href="#" class="btn btn-primary" id="logoutButton">Logout</a>
    `;

    document.getElementById('logoutButton').addEventListener('click', function (e) {
        e.preventDefault();

        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        localStorage.removeItem('currentUser');

        window.location.href = '/jusoor-walaa-frontend-updates/volnteer/login.html';
    });
});

// Homepage Featured Opportunities
const featuredOpportunities = document.getElementById('featuredOpportunities');

if (featuredOpportunities) {
    async function loadFeaturedOpportunities() {
        try {
            const response = await fetch('https://bissanwalid.pythonanywhere.com/api/opportunities/');

            if (!response.ok) {
                throw new Error('Failed to load opportunities');
            }

            const data = await response.json();
            const opportunities = Array.isArray(data) ? data : (data.results || []);

            featuredOpportunities.innerHTML = '';

            if (opportunities.length === 0) {
                featuredOpportunities.innerHTML =
                    '<p class="text-muted">No opportunities available yet.</p>';
                return;
            }

            opportunities.slice(0, 4).forEach(opportunity => {
                const card = document.createElement('div');
                card.className = 'opp-card';

                let imageContainer;

                if (opportunity.image || opportunity.image_url) {
                    imageContainer = document.createElement('img');
                    imageContainer.src = opportunity.image || opportunity.image_url;
                    imageContainer.alt = opportunity.title || 'Opportunity';
                    imageContainer.className = 'opp-img';
                } else {
                    imageContainer = document.createElement('div');
                    imageContainer.className = 'opp-image-placeholder opp-img';
                    imageContainer.textContent = 'JUSOOR';
                }

                const title = document.createElement('h3');
                title.textContent = opportunity.title || 'Untitled Opportunity';

                const category = document.createElement('p');
                category.textContent =
                    opportunity.category?.name || opportunity.category || 'General';

                const organization = document.createElement('p');
                organization.textContent =
                    opportunity.organization?.org_name || 'Organization';

                const location = document.createElement('p');
                location.textContent = opportunity.location || 'Location not specified';

                const link = document.createElement('a');
                link.href = `volnteer/details.html?id=${opportunity.id}`;
                link.className = 'btn btn-primary btn-full';
                link.textContent = 'View Details';

                card.append(imageContainer, title, category, organization, location, link);
                featuredOpportunities.appendChild(card);
            });

        } catch (error) {
            console.error('Featured opportunities error:', error);
            featuredOpportunities.innerHTML =
                '<p class="text-muted">Unable to load opportunities.</p>';
        }
    }

    loadFeaturedOpportunities();
}