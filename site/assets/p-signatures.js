// مراجعة التواقيع المحفوظة واعتمادها (المدير أو مسؤول النواة). الرفض يحذف التوقيع ويشعر صاحبه.
boot("signatures.html", async (m) => {
  let D = [];
  const reload = async () => { const q = await sb.rpc("core_signature_reviews"); if (q.error) { toast(mapErr(q.error), true); return; } D = q.data; list(); };
  function list() {
    const wait = D.filter((x) => !x.approved_at).length;
    m.innerHTML = head("اعتماد التواقيع", `بانتظار المراجعة: ${wait} من ${D.length}. التوقيع يبقى مستعملًا حتى يُرفض.`) +
      (D.length ? `<div class="grid mt" style="grid-template-columns:repeat(auto-fill,minmax(240px,1fr))">${D.map((x, i) => `<article class="card"><h3 style="margin:0 0 6px">${esc(x.name)}</h3>
        <img src="${esc(x.image)}" alt="توقيع ${esc(x.name)}" style="width:100%;height:110px;object-fit:contain;background:#fff;border-radius:8px">
        <p class="sub">${x.approved_at ? "معتمد" + " — " + esc(x.approver || "بفحص التشغيل") : "بانتظار المراجعة"}</p>
        <div class="acts">${x.approved_at ? "" : `<button type="button" class="btn sm" data-ok="${i}">اعتماد</button>`}<button type="button" class="btn sec sm" data-no="${i}">رفض وحذف</button></div></article>`).join("")}</div>`
        : '<p class="sub mt">لا توجد تواقيع محفوظة.</p>');
    const decide = async (x, ok) => { const r = await sb.rpc("core_signature_decide", { p_staff: x.staff_id, p_seen: x.updated_at, p_approve: ok });
      if (r.error) toast(r.error.message, true); else toast(ok ? "اعتُمد التوقيع" : "حُذف التوقيع وأُشعر صاحبه"); reload(); };
    m.querySelectorAll("[data-ok]").forEach((b) => (b.onclick = () => decide(D[b.dataset.ok], true)));
    m.querySelectorAll("[data-no]").forEach((b) => (b.onclick = () => { if (b.dataset.sure !== "1") { b.dataset.sure = "1"; b.textContent = "تأكيد الحذف"; return; } decide(D[b.dataset.no], false); }));
  }
  await reload();
});
