/* =====================================================================
   admin-api.js — يربط صفحات الأدمن الـ 7 بالـ API
   كل صفحة بتحمّل هالملف في آخرها:  <script src="../js/admin-api.js"></script>
   ===================================================================== */
(function () {
  "use strict";

  var API = "https://bissanwalid.pythonanywhere.com/api";
  var LOGIN_PAGE = "../volnteer/login.html";

  /* ---------------------------- أدوات عامة ---------------------------- */

  function logout() {
    ["accessToken", "refreshToken", "currentUser"].forEach(function (k) {
      localStorage.removeItem(k);
    });
    window.location.href = LOGIN_PAGE;
  }

  // حماية الصفحة: لازم مستخدم مسجّل دخول ودوره admin
  function guard() {
    var token = localStorage.getItem("accessToken");
    var user = null;
    try { user = JSON.parse(localStorage.getItem("currentUser") || "null"); } catch (e) {}
    if (!token || !user || user.role !== "admin") {
      window.location.href = LOGIN_PAGE;
      return false;
    }
    return true;
  }

  async function refreshAccess() {
    var refresh = localStorage.getItem("refreshToken");
    if (!refresh) return false;
    try {
      var r = await fetch(API + "/users/token/refresh/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh: refresh }),
      });
      if (!r.ok) return false;
      var d = await r.json();
      localStorage.setItem("accessToken", d.access);
      if (d.refresh) localStorage.setItem("refreshToken", d.refresh);
      return true;
    } catch (e) { return false; }
  }

  // الدالة الأساسية: كل طلبات الـ API بتمر منها
  async function api(path, opts, retried) {
    opts = opts || {};
    var res = await fetch(API + path, {
      method: opts.method || "GET",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + localStorage.getItem("accessToken"),
      },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    });
    if (res.status === 401 && !retried) {
      if (await refreshAccess()) return api(path, opts, true);
      logout();
      throw new Error("Session expired");
    }
    var data = null;
    try { data = await res.json(); } catch (e) {}
    if (!res.ok) {
      var msg = (data && (data.error || data.detail || data.message)) || "Request failed (" + res.status + ")";
      throw new Error(msg);
    }
    return data;
  }

  // يجيب كل الصفحات (الباك بيرجّع 10 بالصفحة) ويرجّع مصفوفة وحدة
  async function apiAll(path) {
    var out = [], page = 1, sep = path.indexOf("?") >= 0 ? "&" : "?";
    while (page <= 50) {
      var d = await api(path + sep + "page=" + page);
      var list = Array.isArray(d) ? d : d.results || [];
      out = out.concat(list);
      if (Array.isArray(d) || !d.next) break;
      page++;
    }
    return out;
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function num(n) { return Number(n || 0).toLocaleString(); }
  function day(s) { return s ? String(s).slice(0, 10) : "—"; }
  function cap(s) { s = String(s || ""); return s.charAt(0).toUpperCase() + s.slice(1); }
  function initials(name) {
    var p = String(name || "?").trim().split(/[\s_.\-]+/).filter(Boolean);
    return ((p[0] || "?")[0] + (p[1] ? p[1][0] : (p[0] || "")[1] || "")).toUpperCase();
  }
  function fullName(u) {
    var n = ((u.first_name || "") + " " + (u.last_name || "")).trim();
    return n || u.username || "";
  }
  function timeAgo(iso) {
    var s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
    if (s < 60) return "just now";
    if (s < 3600) return Math.floor(s / 60) + " min ago";
    if (s < 86400) return Math.floor(s / 3600) + " hrs ago";
    return Math.floor(s / 86400) + " days ago";
  }
  function fail(e) { console.error(e); alert(e.message || "Something went wrong"); }
  function debounce(fn, ms) { var t; return function () { clearTimeout(t); t = setTimeout(fn, ms); }; }

  // يشيل الـ event listeners القديمة من عنصر (اللي كانت تفلتر الصفوف الثابتة)
  function freshen(el) {
    if (!el) return el;
    var c = el.cloneNode(true);
    el.parentNode.replaceChild(c, el);
    return c;
  }

  // تغيير رقم داخل بطاقة إحصائيات حسب عنوانها
  function setStat(label, value, sub) {
    var sp = $$(".stat-card span").filter(function (s) { return s.textContent.trim() === label; })[0];
    if (!sp) return;
    var card = sp.closest(".stat-card");
    var h = $("h3", card); if (h) h.textContent = value;
    if (sub !== undefined) { var p = $("p", card); if (p) p.textContent = sub; }
  }

  // أزرار أرقام الصفحات (بتنسخ شكل الأزرار الموجودة)
  function renderPager(btnBox, page, pages, onPage) {
    if (!btnBox) return;
    if (!btnBox._on) btnBox._on = btnBox.children[0].cloneNode(true);
    if (!btnBox._off) btnBox._off = (btnBox.children[1] || btnBox.children[0]).cloneNode(true);
    var on = btnBox._on, off = btnBox._off;
    btnBox.innerHTML = "";
    var from = Math.max(1, page - 3), to = Math.min(pages, from + 6);
    for (var i = from; i <= to; i++) {
      var b = (i === page ? on : off).cloneNode(true);
      b.textContent = i;
      (function (n) { b.addEventListener("click", function () { onPage(n); }); })(i);
      btnBox.appendChild(b);
    }
  }

  var PAGE = 10; // حجم الصفحة بالباك

  /* ======================== 1) الداشبورد ======================== */
  async function initDashboard() {
    var r = await api("/notifications/reports/admin/");
    var suspended = r.users.total - r.users.active;

    setStat("Total Users", num(r.users.total), "All accounts");
    setStat("Organizations", num(r.organizations.total), "Registered organizations");
    setStat("Active Opportunities", num(r.opportunities.open), "Currently open");
    setStat("Total Hours", num(r.participation.total_hours), "Verified hours");

    // بطاقة Users & Organizations Overview
    var card = $$(".stat-card").filter(function (c) {
      var h = $("h5", c); return h && /Overview/.test(h.textContent);
    })[0];
    if (card) {
      var vals = {
        Volunteers: r.users.volunteers,
        Organizations: r.users.organizations,
        Admins: r.users.admins,
        Suspended: suspended,
      };
      $$("span", card).forEach(function (sp) {
        var key = sp.textContent.trim();
        if (!(key in vals)) return;
        var valueSpan = sp.nextElementSibling;
        if (valueSpan) valueSpan.textContent = num(vals[key]);
        var bar = sp.parentElement.nextElementSibling;
        var fill = bar && bar.firstElementChild;
        if (fill) fill.style.width = Math.max(2, (vals[key] / (r.users.total || 1)) * 100) + "%";
      });
    }

    // آخر المسجّلين (أحدث 5 مستخدمين)
    var users = await api("/users/admin/users/?page=1");
    var rows = $$(".table-like-row");
    if (rows.length) {
      var tpl = rows[0].cloneNode(true), parent = rows[0].parentNode, anchor = rows[0];
      rows.forEach(function (x) { x.remove(); });
      users.results.slice(0, 5).forEach(function (u) {
        var row = tpl.cloneNode(true);
        var c0 = row.children[0], c1 = row.children[1], c2 = row.children[2];
        var p = $("p", c0), sm = $("span", c0);
        if (p) p.textContent = u.username;
        if (sm) sm.textContent = u.email;
        var rs = $("span", c1); if (rs) rs.textContent = cap(u.role);
        if (c2) c2.textContent = day(u.created_at);
        parent.appendChild(row);
      });
    }
  }

  /* ======================== 2) المستخدمين ======================== */
  async function initUsers() {
    var tbody = $("#usersTable tbody");
    var tpl = tbody.querySelector("tr").cloneNode(true);
    tbody.innerHTML = "";

    var search = freshen($("#searchInput")), role = freshen($("#roleFilter")),
        status = freshen($("#statusFilter")), date = freshen($("#dateFilter"));
    // قيم الفلاتر لازم تطابق الباك
    $$("option", role).forEach(function (o) { if (o.value !== "all") o.value = o.value.toLowerCase(); });
    $$("option", status).forEach(function (o) {
      if (o.value === "Active") o.value = "true";
      if (o.value === "Suspended") o.value = "false";
    });
    var showing = $("#showingCount");
    var pager = showing.parentElement.querySelector("div");
    var current = 1;

    async function load(page) {
      current = page || 1;
      var p = new URLSearchParams({ page: current });
      if (search.value.trim()) p.set("search", search.value.trim());
      if (role.value !== "all") p.set("role", role.value);
      if (status.value !== "all") p.set("is_active", status.value);
      if (date.value) {
        p.set("created_at__gte", date.value);
        p.set("created_at__lte", date.value + " 23:59:59");
      }
      var d = await api("/users/admin/users/?" + p.toString());
      tbody.innerHTML = "";
      d.results.forEach(function (u) { tbody.appendChild(userRow(u)); });
      showing.textContent = "Showing " + d.results.length + " of " + d.count + " users";
      renderPager(pager, current, Math.max(1, Math.ceil(d.count / PAGE)), load);
    }

    function userRow(u) {
      var tr = tpl.cloneNode(true);
      ["data-role", "data-status", "data-date"].forEach(function (a) { tr.removeAttribute(a); });
      tr.dataset.id = u.id;
      tr.dataset.active = u.is_active ? "1" : "0";
      var av = $(".avatar", tr); if (av) av.textContent = initials(u.username);
      var nm = $(".avatar", tr).nextElementSibling; if (nm) nm.textContent = u.username;
      var tds = $$("td", tr);
      tds[1].textContent = u.email;
      var rb = $(".badge", tds[2]);
      rb.className = "badge " + (u.role === "volunteer" ? "badge-volunteer" : u.role === "organization" ? "badge-org" : "badge-admin");
      rb.textContent = cap(u.role);
      var sb = $(".badge", tds[3]);
      sb.className = "badge " + (u.is_active ? "badge-active" : "badge-suspended");
      sb.textContent = u.is_active ? "Active" : "Suspended";
      tds[4].textContent = day(u.created_at);
      // قائمة الإجراءات
      $$(".action-dropdown a", tr).forEach(function (a) {
        var t = a.textContent.trim();
        if (/^View/.test(t)) a.dataset.action = "view";
        else if (/^Suspend|^Activate/.test(t)) { a.dataset.action = "toggle"; a.textContent = u.is_active ? "Suspend User" : "Activate User"; }
        else if (/^Delete/.test(t)) a.dataset.action = "delete";
        else a.remove(); // "Edit User": ما في API للتعديل
      });
      return tr;
    }

    tbody.addEventListener("click", async function (e) {
      var a = e.target.closest("a[data-action]"); if (!a) return;
      e.preventDefault();
      var tr = a.closest("tr"), id = tr.dataset.id;
      try {
        if (a.dataset.action === "view") {
          var u = await api("/users/admin/users/" + id + "/");
          alert("Username: " + u.username + "\nEmail: " + u.email + "\nPhone: " + (u.phone || "—") +
                "\nRole: " + u.role + "\nActive: " + (u.is_active ? "Yes" : "No") + "\nJoined: " + day(u.created_at));
        } else if (a.dataset.action === "toggle") {
          await api("/users/admin/users/" + id + "/toggle-status/", { method: "PUT" });
          await load(current); loadStats();
        } else if (a.dataset.action === "delete") {
          if (!confirm("Delete this user permanently?")) return;
          await api("/users/admin/users/" + id + "/delete/", { method: "DELETE" });
          await load(current); loadStats();
        }
      } catch (err) { fail(err); }
    });

    var deb = debounce(function () { load(1).catch(fail); }, 300);
    search.addEventListener("input", deb);
    [role, status, date].forEach(function (el) { el.addEventListener("change", function () { load(1).catch(fail); }); });

    async function loadStats() {
      var r = await api("/notifications/reports/admin/");
      setStat("Total Users", num(r.users.total));
      setStat("Active Users", num(r.users.active));
      setStat("Volunteers", num(r.users.volunteers));
      setStat("Suspended", num(r.users.total - r.users.active));
    }
    await Promise.all([load(1), loadStats()]);
  }

  /* ======================== 3) المنظمات ======================== */
  async function initOrganizations() {
    var tbody = $("#orgsTable tbody");
    var tpl = tbody.querySelector("tr").cloneNode(true);
    var actionTpl = $(".action-dropdown a", tpl).cloneNode(true);
    tbody.innerHTML = "";

    var search = freshen($("#searchInput")), cat = freshen($("#categoryFilter")), status = freshen($("#statusFilter"));
    var showing = $("#showingCount");
    var pager = showing.parentElement.querySelector("div");
    var all = [], current = 1;

    function statusOf(o) { return !o.user_info.is_active ? "Suspended" : o.verified ? "Verified" : "Pending"; }

    function filtered() {
      var q = search.value.trim().toLowerCase();
      return all.filter(function (o) {
        if (cat.value !== "all" && String(o.organization_type || "").toLowerCase() !== cat.value.toLowerCase()) return false;
        if (status.value !== "all" && statusOf(o) !== status.value) return false;
        if (q && (o.org_name + " " + o.user_info.email).toLowerCase().indexOf(q) < 0) return false;
        return true;
      });
    }

    function render(page) {
      current = page || 1;
      var list = filtered();
      var pages = Math.max(1, Math.ceil(list.length / PAGE));
      if (current > pages) current = pages;
      tbody.innerHTML = "";
      list.slice((current - 1) * PAGE, current * PAGE).forEach(function (o) { tbody.appendChild(orgRow(o)); });
      var shown = list.slice((current - 1) * PAGE, current * PAGE).length;
      showing.textContent = "Showing " + shown + " of " + list.length + " organizations";
      renderPager(pager, current, pages, render);
    }

    function orgRow(o) {
      var tr = tpl.cloneNode(true);
      ["data-category", "data-status"].forEach(function (a) { tr.removeAttribute(a); });
      tr.dataset.id = o.id;
      var st = statusOf(o);
      var av = $(".avatar", tr); av.textContent = initials(o.org_name);
      av.nextElementSibling.textContent = o.org_name;
      var tds = $$("td", tr);
      tds[1].textContent = o.user_info.email;
      tds[2].textContent = o.organization_type || "—";
      var b = $(".badge", tds[3]);
      b.className = "badge " + (st === "Verified" ? "badge-verified" : st === "Pending" ? "badge-pending" : "badge-suspended");
      b.textContent = st;
      tds[4].textContent = "—";
      tds[5].textContent = day(o.user_info.created_at);
      var dd = $(".action-dropdown", tr); dd.innerHTML = "";
      function add(label, action) {
        var a = actionTpl.cloneNode(true); a.textContent = label; a.dataset.action = action; dd.appendChild(a);
      }
      add("View Profile", "view");
      add(o.verified ? "Unverify" : "Approve", "verify");
      add(o.user_info.is_active ? "Suspend" : "Activate", "toggle");
      add("Delete", "delete");
      return tr;
    }

    tbody.addEventListener("click", async function (e) {
      var a = e.target.closest("a[data-action]"); if (!a) return;
      e.preventDefault();
      var id = Number(a.closest("tr").dataset.id);
      var o = all.filter(function (x) { return x.id === id; })[0];
      try {
        if (a.dataset.action === "view") {
          alert(o.org_name + "\nType: " + (o.organization_type || "—") + "\nEmail: " + o.user_info.email +
                "\nPhone: " + (o.user_info.phone || "—") + "\nAddress: " + (o.address || "—") +
                "\nWebsite: " + (o.website || "—") + "\nStatus: " + statusOf(o) + "\n\n" + (o.description || ""));
          return;
        }
        if (a.dataset.action === "verify") await api("/users/admin/organizations/" + id + "/verify/", { method: "PUT" });
        if (a.dataset.action === "toggle") await api("/users/admin/users/" + o.user_info.id + "/toggle-status/", { method: "PUT" });
        if (a.dataset.action === "delete") {
          if (!confirm("Delete this organization and its account permanently?")) return;
          await api("/users/admin/users/" + o.user_info.id + "/delete/", { method: "DELETE" });
        }
        await load(); 
      } catch (err) { fail(err); }
    });

    search.addEventListener("input", debounce(function () { render(1); }, 200));
    [cat, status].forEach(function (el) { el.addEventListener("change", function () { render(1); }); });

    async function load() {
      all = await apiAll("/users/admin/organizations/");
      var verified = all.filter(function (o) { return o.verified; }).length;
      var suspended = all.filter(function (o) { return !o.user_info.is_active; }).length;
      setStat("Total Organizations", num(all.length));
      setStat("Verified", num(verified));
      setStat("Pending Verification", num(all.length - verified));
      setStat("Suspended", num(suspended));
      render(current);
    }
    await load();
  }

  /* ======================== 4) التوثيق ======================== */
  async function initVerification() {
    var firstCard = $(".org-card");
    var cardTpl = firstCard.cloneNode(true);
    var listBox = firstCard.parentElement;
    var heading = $("h5", listBox);
    var panel = $(".details-panel");
    var badge = $("#detailsBadge");
    var badgeClass = badge.className, badgeStyle = badge.getAttribute("style"), badgeText = badge.textContent;
    var actions = $("#actionButtonsContainer"), result = $("#decisionResultContainer");
    var pending = [], selected = null;

    function info(label, value) {
      var l = $$(".info-label", panel).filter(function (x) { return x.textContent.trim() === label; })[0];
      if (l && l.nextElementSibling) l.nextElementSibling.textContent = value || "—";
    }
    function resetDecisionUI() {
      badge.className = badgeClass;
      if (badgeStyle === null) badge.removeAttribute("style"); else badge.setAttribute("style", badgeStyle);
      badge.textContent = badgeText;
      actions.style.display = "flex";
      result.style.display = "none"; result.innerHTML = "";
    }
    function showPanel(o) {
      selected = o;
      resetDecisionUI();
      $("h2", panel).textContent = o.org_name;
      info("Category", o.organization_type);
      info("Email", o.user_info.email);
      info("Contact", o.user_info.phone);
      info("Address", o.address);
      info("Description", o.description);
      // ما في مستندات بالـ API
      $$(".doc-item", panel).forEach(function (d) { d.style.display = "none"; });
      var dh = $$("h5", panel).filter(function (h) { return /DOCUMENTS/i.test(h.textContent); })[0];
      if (dh && !$("#docsEmpty")) {
        var p = document.createElement("p");
        p.id = "docsEmpty"; p.style.cssText = "color:#64748b;font-size:0.85rem;margin:0 0 15px";
        p.textContent = "No documents uploaded.";
        dh.insertAdjacentElement("afterend", p);
      }
      var sub = $$("span", panel).filter(function (s) { return /^Submitted:/.test(s.textContent.trim()); })[0];
      if (sub) sub.textContent = "Submitted: " + day(o.user_info.created_at);
    }
    function renderList() {
      $$(".org-card", listBox).forEach(function (c) { c.remove(); });
      var old = $("#noPending"); if (old) old.remove();
      heading.textContent = "PENDING (" + pending.length + ")";
      if (!pending.length) {
        var m = document.createElement("p");
        m.id = "noPending"; m.style.cssText = "color:#64748b;font-size:0.9rem";
        m.textContent = "No pending organizations.";
        listBox.appendChild(m);
        panel.style.display = "none";
        return;
      }
      panel.style.display = "";
      pending.forEach(function (o, i) {
        var c = cardTpl.cloneNode(true);
        c.classList.toggle("active", selected ? o.id === selected.id : i === 0);
        c.dataset.id = o.id;
        $("h4", c).textContent = o.org_name;
        var ps = $$("p", c);
        if (ps[0]) ps[0].textContent = (o.organization_type || "—") + " \u00b7 " + day(o.user_info.created_at);
        if (ps[1]) ps[1].textContent = o.user_info.email;
        listBox.appendChild(c);
      });
      var cur = pending.filter(function (o) { return selected && o.id === selected.id; })[0] || pending[0];
      showPanel(cur);
    }

    // بتستبدل الدوال القديمة اللي كانت بالصفحة
    window.selectOrg = function (el) {
      $$(".org-card").forEach(function (c) { c.classList.remove("active"); });
      el.classList.add("active");
      var o = pending.filter(function (x) { return x.id === Number(el.dataset.id); })[0];
      if (o) showPanel(o);
    };
    window.handleDecision = async function (decision) {
      if (!selected) return;
      try {
        if (decision === "Approve") {
          await api("/users/admin/organizations/" + selected.id + "/verify/", { method: "PUT" });
        } else {
          if (!confirm("Reject this organization? Its account will be suspended.")) return;
          await api("/users/admin/users/" + selected.user_info.id + "/toggle-status/", { method: "PUT" });
        }
      } catch (err) { return fail(err); }
      var ok = decision === "Approve";
      badge.className = "";
      badge.style.cssText = "background-color:" + (ok ? "#dcfce7" : "#fee2e2") + ";color:" + (ok ? "#16a34a" : "#ef4444") +
        ";padding:4px 10px;border-radius:20px;font-size:0.75rem;font-weight:600";
      badge.textContent = ok ? "Approved" : "Rejected";
      actions.style.display = "none";
      result.style.display = "block";
      result.innerHTML = ok ? '<div><i class="fas fa-check"></i> Approved</div>' : "<div>X Rejected</div>";
      var id = selected.id;
      pending = pending.filter(function (x) { return x.id !== id; });
      heading.textContent = "PENDING (" + pending.length + ")";
      var card = $('.org-card[data-id="' + id + '"]'); if (card) card.remove();
    };

    var orgs = await apiAll("/users/admin/organizations/?verified=false");
    pending = orgs.filter(function (o) { return o.user_info.is_active; });
    renderList();
  }

  /* ======================== 5) التقارير ======================== */
  async function initReports() {
    var box = $(".empty-state").parentElement;
    var btn = $(".btn-generate");
    var data = null;

    function tile(label, value) {
      return '<div style="flex:1;min-width:140px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:16px">' +
        '<div style="color:#64748b;font-size:0.8rem;margin-bottom:6px">' + esc(label) + '</div>' +
        '<div style="font-size:1.6rem;font-weight:700;color:#0f172a">' + esc(num(value)) + "</div></div>";
    }
    function row(tiles) { return '<div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:12px">' + tiles.join("") + "</div>"; }

    var builders = {
      "User Report": function (r) {
        return row([tile("Total users", r.users.total), tile("Volunteers", r.users.volunteers),
                    tile("Organizations", r.users.organizations), tile("Admins", r.users.admins)]) +
               row([tile("Active", r.users.active), tile("Suspended", r.users.total - r.users.active)]);
      },
      "Organization Report": function (r) {
        var top = (r.top_organizations || []).map(function (o) {
          return "<tr><td style='padding:8px'>" + esc(o.name) + "</td><td style='padding:8px'>" + esc(o.opportunities_count) + "</td></tr>";
        }).join("");
        return row([tile("Total organizations", r.organizations.total), tile("Verified", r.organizations.verified),
                    tile("Pending", r.organizations.unverified)]) +
          (top ? "<h5 style='margin:18px 0 8px'>Top organizations by opportunities</h5><table style='width:100%;border-collapse:collapse'>" +
                 "<thead><tr><th style='text-align:left;padding:8px'>Organization</th><th style='text-align:left;padding:8px'>Opportunities</th></tr></thead><tbody>" + top + "</tbody></table>" : "");
      },
      "Opportunities Report": function (r) {
        return row([tile("Total opportunities", r.opportunities.total), tile("Open", r.opportunities.open),
                    tile("Closed", r.opportunities.closed), tile("Categories", r.opportunities.categories)]);
      },
      "Applications Report": function (r) {
        var a = r.applications;
        return row([tile("Total applications", a.total), tile("Accepted", a.accepted), tile("Rejected", a.rejected),
                    tile("Pending", Math.max(0, a.total - a.accepted - a.rejected))]);
      },
      "Volunteer Hours Report": function (r) {
        return row([tile("Verified hours", r.participation.total_hours), tile("Completed activities", r.participation.total_activities)]);
      },
    };
    builders["Monthly Activity Report"] = function (r) {
      return ["User Report", "Organization Report", "Opportunities Report", "Applications Report", "Volunteer Hours Report"]
        .map(function (k) { return "<h5 style='margin:16px 0 8px'>" + k + "</h5>" + builders[k](r); }).join("");
    };

    btn.addEventListener("click", async function () {
      var active = $(".report-option.active .report-option-title");
      var name = active ? active.textContent.trim() : "User Report";
      try {
        data = await api("/notifications/reports/admin/");
        box.innerHTML = '<h3 style="margin:0 0 16px;color:#1e293b">' + esc(name) + "</h3>" + builders[name](data) +
          '<p style="color:#94a3b8;font-size:0.8rem;margin-top:16px">Generated ' + new Date().toLocaleString() + " · all-time data</p>";
      } catch (err) { fail(err); }
    });
  }

  /* ======================== 6) الإشعارات ======================== */
  async function initNotifications() {
    var list = $("#notificationsList");
    var tpl = $(".notification-card", list).cloneNode(true);
    list.innerHTML = "";

    var TYPES = {
      application_status: { cat: "User", bg: "bg-user", icon: "far fa-user" },
      new_opportunity: { cat: "Opportunity", bg: "bg-opp", icon: "far fa-calendar-alt" },
      reminder: { cat: "System", bg: "bg-sys", icon: "fas fa-cog" },
      system: { cat: "System", bg: "bg-sys", icon: "fas fa-cog" },
      message: { cat: "User", bg: "bg-user", icon: "far fa-user" },
    };

    function setBg(el, bg) {
      Array.prototype.slice.call(el.classList).forEach(function (c) { if (c.indexOf("bg-") === 0) el.classList.remove(c); });
      el.classList.add(bg);
    }
    function card(n) {
      var t = TYPES[n.type] || TYPES.system;
      var c = tpl.cloneNode(true);
      c.dataset.id = n.id; c.dataset.category = t.cat;
      setBg($(".notification-icon-wrapper", c), t.bg);
      $(".notification-icon-wrapper i", c).className = t.icon;
      $("h4", c).textContent = n.title;
      var b = $(".badge", c); setBg(b, t.bg); b.textContent = t.cat;
      $("p", c).textContent = n.message;
      var footer = $(".btn-read", c).parentElement;
      $("span", footer).textContent = timeAgo(n.created_at);
      if (n.is_read) {
        c.classList.remove("unread");
        var dot = $(".unread-dot", c); if (dot) dot.remove();
        b.style.marginLeft = "10px";
        $(".btn-read", c).remove();
      } else { c.classList.add("unread"); }
      return c;
    }
    function updatePills(items) {
      $$(".filter-pill").forEach(function (p) {
        var f = p.getAttribute("data-filter"), sp = $("span", p);
        if (!sp || f === "all") return;
        sp.textContent = "(" + items.filter(function (n) { return (TYPES[n.type] || TYPES.system).cat === f; }).length + ")";
      });
    }

    var items = await apiAll("/notifications/");
    items.forEach(function (n) { list.appendChild(card(n)); });
    updatePills(items);
    if (!items.length) { list.innerHTML = '<p style="color:#64748b">No notifications.</p>'; }
    if (typeof window.updateUnreadCount === "function") window.updateUnreadCount();

    function markCardRead(c) {
      c.classList.remove("unread");
      var dot = $(".unread-dot", c); if (dot) dot.remove();
      var b = $(".badge", c); if (b) b.style.marginLeft = "10px";
      var r = $(".btn-read", c); if (r) r.remove();
    }
    // بتستبدل الدوال القديمة (الـ onclick في الأزرار بيستدعيها)
    window.markAsRead = async function (btn) {
      var c = btn.closest(".notification-card");
      try { await api("/notifications/" + c.dataset.id + "/read/", { method: "PUT" }); } catch (e) { return fail(e); }
      markCardRead(c); window.updateUnreadCount();
    };
    window.markAllAsRead = async function () {
      try { await api("/notifications/read-all/", { method: "PUT" }); } catch (e) { return fail(e); }
      $$(".notification-card.unread").forEach(markCardRead); window.updateUnreadCount();
    };
    window.deleteNotification = async function (btn) {
      var c = btn.closest(".notification-card");
      try { await api("/notifications/" + c.dataset.id + "/", { method: "DELETE" }); } catch (e) { return fail(e); }
      c.style.opacity = "0";
      setTimeout(function () {
        c.remove(); window.updateUnreadCount();
        items = items.filter(function (n) { return String(n.id) !== c.dataset.id; }); updatePills(items);
      }, 300);
    };
  }

  /* ======================== 7) بروفايل الأدمن ======================== */
  async function initProfile() {
    function fill(u) {
      var name = fullName(u);
      function set(id, v) { var e = document.getElementById(id); if (e) { if ("value" in e) e.value = v; else e.textContent = v; } }
      set("sidebarName", name); set("sidebarEmail", u.email || "");
      set("viewFullName", name); set("viewEmail", u.email || ""); set("viewPhone", u.phone || "—");
      set("editFullName", name); set("editEmail", u.email || ""); set("editPhone", u.phone || "");
    }
    fill(await api("/users/profile/"));

    window.saveProfileChanges = async function () {
      var name = document.getElementById("editFullName").value.trim();
      var parts = name.split(/\s+/);
      try {
        var u = await api("/users/profile/", {
          method: "PATCH",
          body: {
            first_name: parts.shift() || "",
            last_name: parts.join(" "),
            email: document.getElementById("editEmail").value.trim(),
            phone: document.getElementById("editPhone").value.trim(),
          },
        });
        fill(u);
        var cu = JSON.parse(localStorage.getItem("currentUser") || "{}");
        localStorage.setItem("currentUser", JSON.stringify(Object.assign(cu, u)));
        window.toggleEditMode(false);
      } catch (e) { fail(e); }
    };
  }

  /* ----------------------------- التشغيل ----------------------------- */
  var PAGES = {
    "admin-dashboard.html": initDashboard,
    "admin-users.html": initUsers,
    "admin-organizations.html": initOrganizations,
    "admin-verification.html": initVerification,
    "admin-reports.html": initReports,
    "admin-notifications.html": initNotifications,
    "admin-profile.html": initProfile,
  };

  function start() {
    if (!guard()) return;
    $$("a.nav-item").forEach(function (a) {
      if (/Logout/i.test(a.textContent)) a.addEventListener("click", function () {
        ["accessToken", "refreshToken", "currentUser"].forEach(function (k) { localStorage.removeItem(k); });
      });
    });
    var file = decodeURIComponent(location.pathname.split("/").pop());
    var init = PAGES[file];
    if (init) init().catch(fail);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
