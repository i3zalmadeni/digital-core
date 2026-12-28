// تشكيل اللجان والفرق المدرسية (النواة). يقرؤه نظام «الاجتماعات الذكية».
boot("bodies.html", async (m, c) => {
  if (!c.can("assignments:manage")) { location.replace("assignments.html"); return; }
  const ROLE = { chair: "رئيس", rapporteur: "مقرر", member: "عضو" }, KIND = { committee: "لجنة", team: "فريق" };
  const [lQ, sQ] = await Promise.all([sb.rpc("core_bodies_list"), sb.from("staff_members").select("id,full_name").eq("is_active", true).order("full_name")]);
  for (const q of [lQ, sQ]) if (q.error) throw q.error;
  let D = lQ.data; const staff = sQ.data;
  const reload = async () => { const q = await sb.rpc("core_bodies_list"); if (q.error) { toast(mapErr(q.error), true); return; } D = q.data; list(); };
  const active = () => D.bodies.filter((b) => b.status === "active");
  const rules = (t, l) => (l && l.length ? `<h4>${t}</h4><ul>${l.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : "");

  function list() {
    const byGuide = (g) => active().find((b) => b.guide_id === g.id);
    const extra = active().filter((b) => !b.guide_id);
    const card = (title, kind, b, g) => `<article class="card" data-body="${esc(title)}"><small class="sub">${KIND[kind]}</small><h3 style="margin:4px 0">${esc(title)}</h3>
      ${b ? `<ul>${b.members.map((x) => `<li>${esc(x.name)} — ${ROLE[x.role]}</li>`).join("")}</ul>` : '<p class="sub">لم تُشكَّل هذا العام</p>'}
      <div class="acts mt"><button type="button" class="btn ${b ? "sec" : ""} sm" data-edit="${b ? b.id : ""}" data-guide="${g ? g.id : ""}">${b ? "تعديل التشكيل" : "تشكيل"}</button></div></article>`;
    m.innerHTML = head("اللجان والفرق", `تشكيل لجان المدرسة وفرقها للعام ${D.year || "الحالي"}. تظهر أعضاؤها في «الاجتماعات الذكية».`) +
      `<div class="acts"><button type="button" class="btn sec" id="nw">إضافة لجنة أو فريق خارج الدليل</button></div>
       <div class="grid mt" style="grid-template-columns:repeat(auto-fill,minmax(260px,1fr))">${D.guide.map((g) => card(g.title, g.kind, byGuide(g), g)).join("")}${extra.map((b) => card(b.name, b.kind, b, null)).join("")}</div>` + archive();
    m.querySelectorAll("[data-edit]").forEach((x) => (x.onclick = () => form(active().find((b) => b.id === x.dataset.edit), D.guide.find((g) => g.id === x.dataset.guide))));
    m.querySelector("#nw").onclick = () => form(null, null);
  }

  // لجان الأعوام السابقة: للاطلاع فقط
  function archive() {
    const P = D.previous || [];
    if (!P.length) return "";
    return [...new Set(P.map((b) => b.year))].map((y) => `<details class="card mt"><summary>لجان وفرق العام ${esc(y)}</summary>${P.filter((b) => b.year === y).map((b) => `<h4>${esc(b.name)}</h4><ul>${b.members.map((x) => `<li>${esc(x.name)} — ${ROLE[x.role]}</li>`).join("")}</ul>`).join("")}</details>`).join("");
  }

  function form(b, g) {
    g = g || (b && D.guide.find((x) => x.id === b.guide_id));
    const pick = new Map((b ? b.members : []).map((x) => [x.staff_id, x.role]));
    m.innerHTML = `<h2>${esc(b ? b.name : g ? g.title : "لجنة أو فريق جديد")}</h2>
      ${g ? `<details class="card mt"><summary>قواعد الدليل المرجعي</summary>${rules("التشكيل", g.formation)}${rules("الاجتماعات", g.meeting)}</details>` : ""}
      <form class="card mt" id="bf"><div class="fg">
        <div><label for="bn">الاسم</label><input id="bn" required minlength="2" maxlength="120" value="${esc(b ? b.name : g ? g.title : "")}"></div>
        <div><label for="bk">النوع</label><select id="bk" ${g || b ? "disabled" : ""}>${opts(KIND, b ? b.kind : g ? g.kind : "committee")}</select></div>
        <div><label for="bd">تاريخ قرار التشكيل</label><input id="bd" type="date" value="${esc(b?.decided_on || "")}"></div></div>
        <h3 class="sec">الأعضاء</h3><p class="sub">اختر صفة كل عضو، واترك غير الأعضاء على «—».</p>
        <div class="tw"><table><tbody>${staff.map((s) => `<tr><td>${esc(s.full_name)}</td><td><select data-s="${s.id}" aria-label="صفة ${esc(s.full_name)}"><option value="">—</option>${opts(ROLE, pick.get(s.id))}</select></td></tr>`).join("")}</tbody></table></div>
        <p class="err" id="be" role="alert"></p>
        <div class="acts mt"><button class="btn" type="submit">حفظ التشكيل</button><button class="btn sec" type="button" id="bx">رجوع</button>${b ? '<button class="btn sec" type="button" id="bz">إنهاء التشكيل</button>' : ""}</div></form>`;
    scrollTo(0, 0);
    m.querySelector("#bx").onclick = list;
    const bz = m.querySelector("#bz");
    if (bz) bz.onclick = async () => { if (bz.dataset.sure !== "1") { bz.dataset.sure = "1"; bz.textContent = "تأكيد إنهاء التشكيل"; return; }
      const r = await sb.rpc("core_body_end", { p_id: b.id }); if (r.error) { toast(mapErr(r.error), true); return; } toast("أُنهي التشكيل"); reload(); };
    m.querySelector("#bf").onsubmit = async (e) => {
      e.preventDefault();
      const members = [...m.querySelectorAll("[data-s]")].filter((x) => x.value).map((x) => ({ staff_id: x.dataset.s, role: x.value })), err = m.querySelector("#be");
      if (!members.length) { err.textContent = "اختر عضوًا واحدًا على الأقل."; return; }
      const r = await sb.rpc("core_body_save", { p_id: b?.id || null, p_guide: b ? b.guide_id : g?.id || null, p_name: m.querySelector("#bn").value.trim(), p_kind: m.querySelector("#bk").value, p_decided: m.querySelector("#bd").value || null, p_members: members });
      if (r.error) { err.textContent = r.error.message; return; }
      toast("حُفظ التشكيل"); reload();
    };
  }
  list();
});
