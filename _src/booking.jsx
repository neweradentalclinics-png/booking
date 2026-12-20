        const { useState, useEffect, useMemo, useRef } = React;

        // --- إعدادات نفس قاعدة البيانات ---
        const firebaseConfig = {
            apiKey: "AIzaSyDQ17UevaMBy2aVYxsrLNpdQCvn92uSKi0",
            authDomain: "new-era-dental-center.firebaseapp.com",
            projectId: "new-era-dental-center",
            storageBucket: "new-era-dental-center.firebasestorage.app",
            messagingSenderId: "11521109321",
            appId: "1:11521109321:web:49e24509d937ff3e20be98"
        };
        if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
        const db = firebase.firestore();
        // اتصال Firestore بطريقة long polling: الاتصال المباشر (WebChannel) بيرجع 503 عند بعض شبكات النت فالصفحة تفتكر نفسها offline والحجز يفشل
        db.settings({ experimentalForceLongPolling: true, experimentalAutoDetectLongPolling: false, merge: true }); // الاتنين مع بعض بيوقّعوا الصفحة
        const BOOKING_VERSION = '3.3';
        // ===== بيكسل فيسبوك (نفس الكود المتسجل في لوحة الموقع: settings/site → seo.pixel) =====
        // بيسجل PageView لكل زيارة، و Lead لكل حجز جديد (eventID = كود الحجز عشان يتطابق بعدين مع Conversions API)
        // ملحوظة: ممنوع نبعت اسم الخدمة أو التخصص لفيسبوك (بيعتبرها بيانات صحية وممكن يقيّد البيكسل) — الفرع بس.
        const neTrack = (name, params, eventID) => { try { if (window.fbq) window.fbq('track', name, params || {}, eventID ? { eventID } : undefined); } catch (e) { } };
        // نفس الحجز من السيرفر (Conversions API) بنفس الكود، عشان اللي البيكسل بيتوهه يتحسب
        const neGoogle = code => { try { if (!window.gtag) return; window.gtag('event', 'generate_lead', { method: 'booking_page' }); if (window.__neAdsBook) window.gtag('event', 'conversion', { send_to: window.__neAdsBook, transaction_id: code }); } catch (e) { } };
        const ck = n => (document.cookie.match('(?:^|; )' + n + '=([^;]*)') || [])[1] || '';
        const neCapi = (code, phone) => { try { fetch('/api/capi', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code, phone, url: location.href, fbp: ck('_fbp'), fbc: ck('_fbc') }) }).catch(() => { }); } catch (e) { } };
        // البيكسل الأساسي مكتوب هنا مباشرة ويشتغل فوراً — مش مستني Firebase (لو حد قراءات Firebase خلص، التتبع كان بيقف خالص)
        const NE_PIXEL = '865216456362855';
        try {
            !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
            // اسم الخدمة/القسم بيتشال من الرابط قبل ما البيكسل يقراه (الصفحة بتقرا النسخة الأصلية من __neQS)، والتجميع التلقائي لنصوص الزراير مقفول
            window.__neQS = location.search;
            try { const q = new URLSearchParams(location.search); if (q.has('service') || q.has('dept')) { q.delete('service'); q.delete('dept'); const qs = q.toString(); history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '') + location.hash); } } catch (e) { }
            window.fbq('set', 'autoConfig', false, NE_PIXEL); window.fbq('init', NE_PIXEL); window.fbq('track', 'PageView');
        } catch (e) { }
        (() => {
            try {
                db.collection('settings').doc('site').get().then(d => {
                    const se = (d.exists && d.data().seo) || {};
                    // جوجل: Analytics + تحويل الحجز في Google Ads (نفس الأكواد اللي في لوحة الموقع)
                    try {
                        const ga = String(se.ga4 || '').trim().toUpperCase(), aw = String(se.adsBook || '').trim();
                        const gaOk = /^G-[A-Z0-9]{4,}$/.test(ga), awOk = /^AW-\d{6,}\/[\w-]{4,}$/i.test(aw);
                        if ((gaOk || awOk) && !window.gtag) {
                            window.dataLayer = window.dataLayer || []; window.gtag = function () { window.dataLayer.push(arguments); };
                            const sc = document.createElement('script'); sc.async = true; sc.src = 'https://www.googletagmanager.com/gtag/js?id=' + (gaOk ? ga : aw.split('/')[0]); document.head.appendChild(sc);
                            window.gtag('js', new Date()); if (gaOk) window.gtag('config', ga); if (awOk) window.gtag('config', aw.split('/')[0]);
                            window.__neAdsBook = awOk ? aw : '';
                        }
                    } catch (e) { }
                    // لو في لوحة الموقع بيكسل تاني غير الأساسي، بنشغّله كمان (الأساسي شغال من الأول)
                    const px = String(se.pixel || '').trim();
                    if (!/^\d{8,20}$/.test(px) || px === NE_PIXEL || !window.fbq) return;
                    window.fbq('set', 'autoConfig', false, px); window.fbq('init', px); window.fbq('trackSingle', px, 'PageView');
                }).catch(() => { });
            } catch (e) { }
        })();
        // ===== قسم الجلدية =====
        // أي تخصص اسمه فيه "جلد/بشرة/Derma/Skin" (أو dept = 'derma') بيتحسب جلدية: خدماته ودكاترته بيظهروا تحت "جلدية" بس،
        // والفروع اللي بتظهر في الجلدية هي اللي فيها دكتور جلدية. لو مفيش بيانات جلدية في السيستم، الاختيار مش بيظهر خالص.
        const DERMA_RE = /جلد|بشر[ةه]|derma|skin/i;
        const isDermaSpec = sp => !!sp && (sp.dept === 'derma' || DERMA_RE.test(sp.name || '') || DERMA_RE.test(sp.nameEn || ''));
        function deptView(pub, dept) {
            const dSpec = new Set(pub.specialties.filter(isDermaSpec).map(x => x.id));
            if (!dSpec.size) return { ...pub, hasDerma: false, dermaBranches: [] };
            const docIsDerma = d => (d.specs || []).some(id => dSpec.has(id));
            const docIsDental = d => !(d.specs || []).length || (d.specs || []).some(id => !dSpec.has(id));
            const dermaDocs = pub.doctors.filter(docIsDerma);
            const dermaBranchIds = new Set(dermaDocs.flatMap(d => d.branchIds || []));
            const dermaBranches = pub.branches.filter(b => dermaBranchIds.has(b.id));
            const hasDerma = dermaBranches.length > 0;
            if (!hasDerma) return { ...pub, specialties: pub.specialties.filter(x => !dSpec.has(x.id)), services: pub.services.filter(x => !dSpec.has(x.specialtyId)), hasDerma: false, dermaBranches: [] };
            const derma = dept === 'derma';
            return {
                ...pub, hasDerma, dermaBranches,
                branches: derma ? dermaBranches : pub.branches,
                specialties: pub.specialties.filter(x => dSpec.has(x.id) === derma),
                services: pub.services.filter(x => dSpec.has(x.specialtyId) === derma),
                doctors: pub.doctors.filter(d => derma ? docIsDerma(d) : docIsDental(d)).map(d => derma ? d : { ...d, specs: (d.specs || []).filter(id => !dSpec.has(id)) })
            };
        }
        // تخزين بسيط على جهاز الزائر (لو المتصفح مانعه بنكمّل عادي)
        const lsGet = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
        // الأكواد اللي اتعملت من الجهاز ده (عشان صاحب الحجز يتابع من غير ما يكتب رقمه تاني)
        const myCodes = () => { try { return JSON.parse(localStorage.getItem('ne_my_codes') || '[]'); } catch (e) { return []; } };
        const addMyCode = c => { try { localStorage.setItem('ne_my_codes', JSON.stringify([c, ...myCodes().filter(x => x !== c)].slice(0, 20))); } catch (e) {} };
        const digits = v => String(v || '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\D/g, '');
        const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
        // منع إرسال الحجز/الاستشارة مرتين لو الزرار اتداس مرتين ورا بعض
        let SEND_LOCK = 0;
        const lockSend = () => { const now = Date.now(); if (now - SEND_LOCK < 20000) return false; SEND_LOCK = now; return true; };
        const unlockSend = () => { SEND_LOCK = 0; };

        // --- إعدادات الصفحة من الرابط: embed=1 (جوه الموقع) / lang=en / tab=book|consult|track / service=اسم الخدمة ---
        const QS = new URLSearchParams(window.__neQS != null ? window.__neQS : location.search);
        const EMBED = QS.get('embed') === '1';
        const LANG = QS.get('lang') === 'en' ? 'en' : 'ar';
        const T = (ar, en) => LANG === 'en' ? en : ar;
        document.documentElement.lang = LANG; document.documentElement.dir = LANG === 'en' ? 'ltr' : 'rtl';
        if (EMBED) document.body.style.background = 'transparent';

        // --- أدوات ---
        const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        const newCode = (n = 8) => { let r = ''; for (let i = 0; i < n; i++) r += CODE_CHARS.charAt(Math.floor(Math.random() * CODE_CHARS.length)); return r; };
        const localDay = (d = new Date()) => d.toLocaleDateString('en-CA');
        const SLOTS = (() => { const s = []; for (let i = 16; i <= 21; i++) { s.push(i + ':00', i + ':30'); } s.push('22:00'); return s; })();
        const fmtTime = v => { const [h, m] = v.split(':').map(Number); return (h % 12 || 12) + ':' + String(m).padStart(2, '0') + ' ' + (h >= 12 ? T('م', 'PM') : T('ص', 'AM')); };
        const slotId = (b, d, date, time) => [b, d || 'none', date, time].join('_');
        // حد أقصى للحجوزات الجاية لكل رقم موبايل — نفس اللي في الموقع، والقواعد (firestore.rules) بتشترطه في كل حجز أونلاين
        const BK_MAX_PER_PHONE = 2;
        // v3.3: رقم الموبايل لازم يبقى كامل وصحيح — مصر 11 رقم (010/011/012/015)، وباقي الدول العربية بمفتاحها وعدد أرقامها
        const CC = [['EG', '+20', 'مصر', 'Egypt', '🇪🇬', /^01[0125]\d{8}$/, '01xxxxxxxxx'], ['SA', '+966', 'السعودية', 'Saudi Arabia', '🇸🇦', /^5\d{8}$/, '5xxxxxxxx'], ['AE', '+971', 'الإمارات', 'UAE', '🇦🇪', /^5\d{8}$/, '5xxxxxxxx'], ['KW', '+965', 'الكويت', 'Kuwait', '🇰🇼', /^[569]\d{7}$/, 'xxxxxxxx'],
            ['QA', '+974', 'قطر', 'Qatar', '🇶🇦', /^[3567]\d{7}$/, 'xxxxxxxx'], ['BH', '+973', 'البحرين', 'Bahrain', '🇧🇭', /^[36]\d{7}$/, 'xxxxxxxx'], ['OM', '+968', 'عُمان', 'Oman', '🇴🇲', /^[79]\d{7}$/, 'xxxxxxxx'], ['JO', '+962', 'الأردن', 'Jordan', '🇯🇴', /^7[789]\d{7}$/, '7xxxxxxxx'],
            ['SD', '+249', 'السودان', 'Sudan', '🇸🇩', /^[19]\d{8}$/, '9xxxxxxxx'], ['LY', '+218', 'ليبيا', 'Libya', '🇱🇾', /^9[1-6]\d{7}$/, '9xxxxxxxx'], ['IQ', '+964', 'العراق', 'Iraq', '🇮🇶', /^7\d{9}$/, '7xxxxxxxxx'], ['SY', '+963', 'سوريا', 'Syria', '🇸🇾', /^9\d{8}$/, '9xxxxxxxx'],
            ['LB', '+961', 'لبنان', 'Lebanon', '🇱🇧', /^(3\d{6}|(7\d|81)\d{6})$/, '3xxxxxx'], ['PS', '+970', 'فلسطين', 'Palestine', '🇵🇸', /^5[69]\d{7}$/, '59xxxxxxx'], ['YE', '+967', 'اليمن', 'Yemen', '🇾🇪', /^7\d{8}$/, '7xxxxxxxx'], ['TN', '+216', 'تونس', 'Tunisia', '🇹🇳', /^[2459]\d{7}$/, 'xxxxxxxx'],
            ['DZ', '+213', 'الجزائر', 'Algeria', '🇩🇿', /^[567]\d{8}$/, '5xxxxxxxx'], ['MA', '+212', 'المغرب', 'Morocco', '🇲🇦', /^[67]\d{8}$/, '6xxxxxxxx'], ['MR', '+222', 'موريتانيا', 'Mauritania', '🇲🇷', /^[234]\d{7}$/, 'xxxxxxxx'], ['SO', '+252', 'الصومال', 'Somalia', '🇸🇴', /^[679]\d{7,8}$/, '6xxxxxxx'],
            ['DJ', '+253', 'جيبوتي', 'Djibouti', '🇩🇯', /^77\d{6}$/, '77xxxxxx'], ['KM', '+269', 'جزر القمر', 'Comoros', '🇰🇲', /^[34]\d{6}$/, '3xxxxxx']];
        const digitsOf = v => String(v || '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/\D/g, '');
        // بيرجع الرقم بالشكل اللي بيتسجل (مصر: 01xxxxxxxxx — غير كده: +كود الدولة والرقم) أو null لو غلط
        const fullPhone = (cc, num) => { const c = CC.find(x => x[0] === cc) || CC[0]; let d = digitsOf(num);
            if (c[0] === 'EG') { if (d.startsWith('20') && d.length === 12) d = d.slice(2); if (d.startsWith('0020')) d = d.slice(4); if (/^1[0125]\d{8}$/.test(d)) d = '0' + d; return c[5].test(d) ? d : null; }
            const k = c[1].slice(1); if (d.startsWith('00' + k)) d = d.slice(2 + k.length); else if (d.startsWith(k) && !c[5].test(d)) d = d.slice(k.length); d = d.replace(/^0+/, ''); return c[5].test(d) ? c[1] + d : null; };
        const splitPhone = ph => { const p = String(ph || ''); if (p.startsWith('+')) { const c = CC.filter(x => x[0] !== 'EG').sort((a, b) => b[1].length - a[1].length).find(x => p.startsWith(x[1])); if (c) return { cc: c[0], num: p.slice(c[1].length) }; } return { cc: 'EG', num: p }; };
        const phoneErr = (cc, T) => { const c = CC.find(x => x[0] === cc) || CC[0]; return c[0] === 'EG' ? T('رقم الموبايل لازم يبقى 11 رقم ويبدأ بـ 010 أو 011 أو 012 أو 015', 'Mobile must be 11 digits starting with 010, 011, 012 or 015') : T('رقم الموبايل مش صحيح لـ ' + c[2] + ' — اكتبه كامل من غير مفتاح الدولة (مثال: ' + c[6] + ')', 'Invalid ' + c[3] + ' mobile number — enter it in full without the country code (e.g. ' + c[6] + ')'); };
        function PhoneField({ cc, num, onCc, onNum, T, ph, inp }) { const c = CC.find(x => x[0] === cc) || CC[0];
            return <div className="flex gap-2" dir="ltr"><select value={cc} onChange={e => onCc(e.target.value)} className={inp + ' !w-[128px] shrink-0 text-left px-2'} aria-label={T('مفتاح الدولة', 'Country code')}>{CC.map(x => <option key={x[0]} value={x[0]}>{x[4] + ' ' + x[1] + ' ' + T(x[2], x[3])}</option>)}</select>
                <input required type="tel" inputMode="numeric" maxLength={20} value={num} onChange={e => onNum(e.target.value)} placeholder={ph || c[6]} dir="ltr" className={inp + ' text-left flex-1 min-w-0'} /></div>; }
        const bkPhoneKey = ph => String(ph || '').replace(/\D/g, '').slice(-10);
        const bkPb = list => ({ list, toks: list.map(x => x.t), at: Date.now() });
        // ===== مصدر الحجز: حملة ميتا / جوجل / الموقع / واتساب / مباشر — بيتحفظ أول ما الزائر يدخل (30 يوم) ويتسجل مع الحجز =====
        const ATTR_KEY = 'ne_attrib_v1';
        const neAttrib = (() => {
            try {
                const q = new URLSearchParams(location.search), g = k => String(q.get(k) || '').slice(0, 100);
                const ref = (() => { try { return document.referrer ? new URL(document.referrer).hostname : ''; } catch (e) { return ''; } })();
                const utm = { utm_source: g('utm_source'), utm_medium: g('utm_medium'), utm_campaign: g('utm_campaign'), utm_content: g('utm_content'), utm_term: g('utm_term') };
                const src = (utm.utm_source || '').toLowerCase(), med = (utm.utm_medium || '').toLowerCase();
                let channel = q.get('fbclid') || /facebook|fb|instagram|ig|meta/.test(src) ? 'meta' : q.get('gclid') || q.get('gbraid') || q.get('wbraid') || /google/.test(src) ? 'google' : /whatsapp|wa/.test(src) || /whatsapp|wa\.me/.test(ref) ? 'whatsapp' : /tiktok/.test(src) ? 'tiktok' : /neweradentalcenter/.test(ref) ? 'website' : /facebook|instagram/.test(ref) ? 'meta' : /google\./.test(ref) ? 'google' : '';
                if (q.get('src')) channel = g('src').toLowerCase();
                const paid = !!(q.get('fbclid') || q.get('gclid') || q.get('gbraid') || q.get('wbraid') || /cpc|paid|ads?|cpm/.test(med));
                const cur = { channel: channel || 'direct', paid, ...Object.fromEntries(Object.entries(utm).filter(([, v]) => v)), ...(q.get('fbclid') ? { fbclid: '1' } : {}), ...(q.get('gclid') || q.get('gbraid') || q.get('wbraid') ? { gclid: '1' } : {}), ...(ref ? { ref: ref.slice(0, 80) } : {}), landing: location.pathname.slice(0, 60), at: new Date().toISOString() };
                const old = lsGetA();
                // أول لمسة إعلانية بتكسب (لو الزائر رجع بعدين مباشر، الحجز بيتحسب للإعلان اللي جابه)
                const keep = old && Date.now() - Date.parse(old.at || 0) < 30 * 864e5 && (old.channel !== 'direct' && (cur.channel === 'direct' || cur.channel === 'website')) ? old : cur;
                try { localStorage.setItem(ATTR_KEY, JSON.stringify(keep)); } catch (e) { }
                return keep;
            } catch (e) { return { channel: 'direct' }; }
            function lsGetA() { try { return JSON.parse(localStorage.getItem(ATTR_KEY) || 'null'); } catch (e) { return null; } }
        })();
        const attribDoc = () => { const a = neAttrib || {}, o = {}; ['channel', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid', 'gclid', 'ref', 'landing'].forEach(k => { if (a[k]) o[k] = String(a[k]).slice(0, 100); }); o.paid = !!a.paid; o.via = 'booking'; return o; };
        const doctorWorks = (doc, branchId, date) => { const days = doc && doc.days && doc.days[branchId]; if (!date || !Array.isArray(days) || !days.length) return true; return days.includes(new Date(date + 'T00:00:00').getDay()); };
        const num = x => Number(x) || 0;
        const money = n => num(n).toLocaleString('en-US') + ' ' + T('ج', 'EGP');
        const priceText = s => { const a = num(s.priceFrom), b = num(s.priceTo); if (!a && !b) return T('حسب الحالة', 'Varies'); return (!b || b === a) ? money(a) : num(a).toLocaleString('en-US') + ' – ' + money(b); };
        // خريطة الفرع: كود التضمين من جوجل، أو رابط فيه إحداثيات، أو العنوان
        const mapSrc = b => {
            const e = String(b.mapEmbed || '').trim();
            const m = e.match(/src=["']([^"']+)["']/); if (m) return m[1];
            if (/^https:\/\/(www\.)?google\.[^/]+\/maps\/embed/.test(e)) return e;
            const ll = String(b.mapsLink || '').match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) || String(b.mapsLink || '').match(/[?&]q=(-?\d+\.\d+),(-?\d+\.\d+)/);
            const q = ll ? ll[1] + ',' + ll[2] : (e || [b.name, b.address].filter(Boolean).join(' ') || 'New Era Dental Center');
            return 'https://maps.google.com/maps?q=' + encodeURIComponent(q) + '&z=16&hl=' + LANG + '&output=embed';
        };

        // --- أيقونات ---
        const I = {
            check: (s = 22) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>,
            pin: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>,
            clock: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>,
            wait: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 22h14M5 2h14M17 22v-4.17a2 2 0 0 0-.59-1.42L12 12l-4.41 4.41A2 2 0 0 0 7 17.83V22M7 2v4.17a2 2 0 0 0 .59 1.42L12 12l4.41-4.41A2 2 0 0 0 17 6.17V2"/></svg>,
            money: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2"/></svg>,
            phone: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/></svg>,
            x: () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        };

        // --- البيانات العامة (فروع، دكاترة، تخصصات، خدمات) ---
        function usePublicData() {
            // آخر بيانات محفوظة على الجهاز: الصفحة تفتح فوراً بيها، وبعدين تتحدّث من قاعدة البيانات
            const [st, setSt] = useState(() => { const c = lsGet('ne_bk_pub'); return c && Array.isArray(c.branches) && c.branches.length ? { ...c, status: 'ok' } : { status: 'loading', branches: [], doctors: [], specialties: [], services: [] }; });
            useEffect(() => { if (st.status === 'ok' && st.branches.length) lsSet('ne_bk_pub', { branches: st.branches, doctors: st.doctors, specialties: st.specialties, services: st.services }); }, [st]);
            const [tryN, setTryN] = useState(0);
            // توفير قراءات Firestore: البيانات العامة من النسخة المتخزنة على سيرفر الموقع (بتتحدّث كل نص ساعة)، ولو فشلت نقرا مباشر
            const [live, setLive] = useState(false);
            useEffect(() => {
                let dead = false;
                const sortO = a => a.sort((x, y) => (x.order ?? 999) - (y.order ?? 999) || (x.name || '').localeCompare(y.name || '', 'ar'));
                fetch('https://neweradentalcenter.com/api/public').then(r => r.ok ? r.json() : null).then(j => {
                    if (dead) return;
                    if (j && j.ok && Array.isArray(j.branches) && j.branches.length) setSt({ status: 'ok', branches: sortO(j.branches.slice()), doctors: j.doctors || [], specialties: sortO((j.specialties || []).slice()), services: sortO((j.services || []).slice()) });
                    else setLive(true);
                }).catch(() => { if (!dead) setLive(true); });
                return () => { dead = true; };
            }, []);
            useEffect(() => {
                if (!live) return;
                const sortO = a => a.sort((x, y) => (x.order ?? 999) - (y.order ?? 999) || (x.name || '').localeCompare(y.name || '', 'ar'));
                const map = s => s.docs.map(d => ({ id: d.id, ...d.data() }));
                let t;
                const fail = e => { console.error(e); setSt(p => p.status === 'ok' ? p : { ...p, status: 'error' }); t = setTimeout(() => setTryN(n => n + 1), 4000); };
                const u = [
                    db.collection('branches').onSnapshot(s => setSt(p => ({ ...p, status: 'ok', branches: sortO(map(s)) })), fail),
                    db.collection('public_doctors').onSnapshot(s => setSt(p => ({ ...p, doctors: map(s) })), fail),
                    db.collection('specialties').onSnapshot(s => setSt(p => ({ ...p, specialties: sortO(map(s)) })), () => {}),
                    db.collection('services').onSnapshot(s => setSt(p => ({ ...p, services: sortO(map(s)).filter(x => x.active !== false && x.web !== false) })), () => {})
                ];
                return () => { u.forEach(f => f()); clearTimeout(t); };
            }, [tryN, live]);
            return st;
        }

        // --- كارت بيانات الفرع: الخريطة على جنب والتفاصيل على الجنب التاني ---
        function BranchInfo({ b, estimate }) {
            const rows = [
                b.address && [I.pin(), T('العنوان', 'Address'), b.address],
                b.hours && [I.clock(), T('مواعيد العمل', 'Working hours'), b.hours],
                b.waitTime && [I.wait(), T('مدة الانتظار المتوقعة', 'Expected waiting time'), b.waitTime],
                [I.money(), T('التكلفة المتوقعة', 'Expected cost'), estimate || (b.consultFee ? T('الكشف: ', 'Consultation: ') + b.consultFee : T('بتتحدد بعد الكشف', 'Determined after examination'))],
                b.phone && [I.phone(), T('تليفون الفرع', 'Branch phone'), <a href={'tel:' + b.phone} dir="ltr" className="underline">{b.phone}</a>]
            ].filter(Boolean);
            return (
                <div className="grid md:grid-cols-2 gap-4 animate-fade-in">
                    <div className="rounded-2xl overflow-hidden border border-gray-100 bg-gray-100 min-h-[220px] md:min-h-[260px] relative">
                        <iframe title="map" src={mapSrc(b)} className="absolute inset-0 w-full h-full border-0" loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen></iframe>
                    </div>
                    <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100 space-y-3">
                        <p className="font-black text-gray-900">{T('فرع ', '')}{b.name}</p>
                        {rows.map(([ic, l, v], i) => <div key={i} className="flex gap-2.5"><span className="text-gold-600 mt-0.5 shrink-0">{ic}</span><div className="min-w-0"><p className="text-[11px] font-bold text-gray-400">{l}</p><div className="text-sm font-bold text-gray-800 break-words">{v}</div></div></div>)}
                        {b.mapsLink && <a href={b.mapsLink} target="_blank" rel="noreferrer" className="inline-block text-xs font-black text-blue-600">{T('افتح على جوجل مابس ↗', 'Open in Google Maps ↗')}</a>}
                    </div>
                </div>
            );
        }

        // --- اختيار الفرع ---
        function BranchPicker({ branches, value, onChange }) {
            return <div className="flex flex-wrap gap-2">{branches.map(b => <button key={b.id} type="button" onClick={() => onChange(b.id)} className={`px-4 py-2.5 rounded-xl text-sm font-black border-2 transition-all ${value === b.id ? 'bg-gold-500 text-white border-gold-500 shadow-md' : 'bg-white text-gray-700 border-gray-200 hover:border-gold-400'}`}>{b.name}</button>)}</div>;
        }

        const Label = ({ n, children }) => <p className="text-sm font-black text-gray-800 mb-2 flex items-center gap-2">{n && <span className="w-6 h-6 rounded-full bg-gold-500 text-white text-xs flex items-center justify-center shrink-0">{n}</span>}{children}</p>;
        const inp = "w-full bg-gray-50 border border-gray-200 p-3.5 rounded-2xl outline-none focus:border-gold-500 font-bold transition-colors";

        // ===================== حجز موعد =====================
        function BookForm({ pub: pubAll, initial, onDone, alert }) {
            const editing = !!(initial && initial.id);
            const [dept, setDept] = useState(() => {
                if (QS.get('dept') === 'derma') return 'derma';
                if (initial && initial.id) { const v = deptView(pubAll, 'derma'); if (v.hasDerma && ((initial.serviceIds || []).some(id => v.services.some(x => x.id === id)) || (initial.doctorId && v.doctors.some(d => d.id === initial.doctorId) && !deptView(pubAll, 'dental').doctors.some(d => d.id === initial.doctorId)))) return 'derma'; }
                return 'dental';
            });
            const pub = useMemo(() => deptView(pubAll, dept), [pubAll, dept]);
            const [f, setF] = useState(() => ({ name: '', phone: '', cc: 'EG', branchId: '', serviceIds: [], doctorId: '', date: '', time: '', ...(initial ? { name: initial.patientName, ...((p0 => ({ phone: p0.num, cc: p0.cc }))(splitPhone(initial.phone))), branchId: initial.branchId, serviceIds: initial.serviceIds || [], doctorId: initial.doctorId || '', date: initial.date, time: initial.time } : {}) }));
            const [daySlots, setDaySlots] = useState([]);
            const [busy, setBusy] = useState(false);
            const presetDone = useRef(false);
            // حجز قديم من غير serviceIds: نطابق الخدمات بالاسم
            useEffect(() => {
                if (!editing || (initial.serviceIds || []).length || !initial.service || !pub.services.length || f.serviceIds.length) return;
                const names = initial.service.split(/[،,]/).map(x => x.trim());
                const ids = pub.services.filter(x => names.includes(x.name)).map(x => x.id);
                if (ids.length) set({ serviceIds: ids });
            }, [pub.services]);
            const set = p => setF(x => ({ ...x, ...p }));
            const switchDept = d => { if (d === dept) return; setDept(d); const v = deptView(pubAll, d); setF(x => ({ ...x, serviceIds: [], doctorId: '', time: '', branchId: v.branches.some(b => b.id === x.branchId) ? x.branchId : (v.branches.length === 1 ? v.branches[0].id : '') })); };
            // الجلدية في فرع واحد: نختاره لوحده
            useEffect(() => { if (dept === 'derma' && !f.branchId && pub.branches.length === 1) set({ branchId: pub.branches[0].id }); }, [dept, pub.branches.length]);
            // خدمة جاية من صفحة خدمة في الموقع
            useEffect(() => {
                const want = (QS.get('service') || '').trim();
                if (presetDone.current || !want || !pub.services.length || editing) return;
                presetDone.current = true;
                const s = pub.services.find(x => x.name === want) || pub.services.find(x => want.includes(x.name) || x.name.includes(want));
                if (s) set({ serviceIds: [s.id] });
            }, [pub.services]);
            useEffect(() => {
                if (!f.date) { setDaySlots([]); return; }
                return db.collection('booked_slots').where('date', '==', f.date).onSnapshot(s => setDaySlots(s.docs.map(d => d.data())), e => console.error(e));
            }, [f.date]);
            const branch = pub.branches.find(b => b.id === f.branchId);
            const chosen = pub.services.filter(s => f.serviceIds.includes(s.id));
            const specIds = [...new Set(chosen.map(s => s.specialtyId).filter(Boolean))];
            const branchDocs = pub.doctors.filter(d => Array.isArray(d.branchIds) && d.branchIds.includes(f.branchId));
            const scored = branchDocs.map(d => ({ d, n: specIds.filter(id => (d.specs || []).includes(id)).length })).sort((a, b) => b.n - a.n || (a.d.name || '').localeCompare(b.d.name || '', 'ar'));
            const matched = specIds.length ? scored.filter(x => x.n > 0) : scored;
            const suggest = matched.length ? matched : scored;
            const specName = id => (pub.specialties.find(s => s.id === id) || {}).name;
            const doc = pub.doctors.find(d => d.id === f.doctorId);
            const off = !!(f.doctorId && f.date && !doctorWorks(doc, f.branchId, f.date));
            const own = editing && initial.branchId === f.branchId && (initial.doctorId || '') === f.doctorId && initial.date === f.date ? initial.time : null;
            const booked = new Set(daySlots.filter(x => x.branchId === f.branchId && (x.doctorId || '') === f.doctorId && x.time !== own).map(x => x.time));
            const today = localDay(), now = new Date();
            const slots = (!f.doctorId || !f.date || off) ? [] : SLOTS.filter(v => { if (booked.has(v)) return false; if (f.date === today) { const [h, m] = v.split(':').map(Number); if (h * 60 + m <= now.getHours() * 60 + now.getMinutes() && v !== own) return false; } return true; });
            const lo = chosen.reduce((t, s) => t + num(s.priceFrom), 0), hi = chosen.reduce((t, s) => t + (num(s.priceTo) || num(s.priceFrom)), 0);
            const estimate = chosen.length ? (lo || hi ? (hi > lo ? num(lo).toLocaleString('en-US') + ' – ' + money(hi) : money(lo)) : T('حسب الحالة', 'Varies')) : '';
            const toggleSvc = id => set({ serviceIds: f.serviceIds.includes(id) ? f.serviceIds.filter(x => x !== id) : [...f.serviceIds, id], doctorId: '', time: '' });
            useEffect(() => { if (f.time && !slots.includes(f.time)) set({ time: '' }); }, [daySlots, f.doctorId, f.date, off]);

            const submit = async e => {
                e.preventDefault();
                if (!f.branchId) return alert('error', T('اختار الفرع', 'Choose a branch'));
                if (!f.doctorId) return alert('error', T('اختار الدكتور', 'Choose a doctor'));
                if (off) return alert('error', T('الدكتور مش متاح في اليوم ده', 'Doctor not available that day'));
                if (!f.time) return alert('error', T('اختار الوقت', 'Choose a time'));
                const fp = fullPhone(f.cc, f.phone); if (!fp) return alert('error', phoneErr(f.cc, T));
                if (!lockSend()) return; setBusy(true);
                const base = { patientName: f.name.trim(), phone: fp, branchId: f.branchId, doctorId: f.doctorId, doctorName: (doc && doc.name) || '', service: (chosen.map(s => s.name).join('، ') || T('كشف', 'Checkup')).slice(0, 200), serviceIds: f.serviceIds.slice(0, 20), estimate: (estimate || (branch && branch.consultFee ? T('الكشف: ', 'Consultation: ') + branch.consultFee : '')).slice(0, 80), date: f.date, time: f.time };
                const sid = slotId(base.branchId, base.doctorId, base.date, base.time);
                try {
                    if (editing) {
                        const oldSid = slotId(initial.branchId, initial.doctorId, initial.date, initial.time);
                        const appRef = db.collection('appointments').doc(initial.id);
                        const ch = (base.date !== initial.date || base.time !== initial.time || base.doctorId !== (initial.doctorId || '')) ? { rescheduledAt: new Date().toISOString(), rescheduledBy: 'patient', prevDate: initial.date || '', prevTime: initial.time || '', prevDoctorId: initial.doctorId || '', prevDoctorName: initial.doctorName || '' } : {};
                        await db.runTransaction(async tx => {
                            const cur = await tx.get(appRef); if (!cur.exists) throw new Error('GONE');
                            const oldPb = initial.pbTok && initial.phoneKey ? db.collection('phone_book').doc(initial.phoneKey) : null, pbSn = oldPb ? await tx.get(oldPb) : null;
                            const slotTaken = sid !== oldSid && (await tx.get(db.collection('booked_slots').doc(sid))).exists;
                            if (slotTaken) throw new Error('SLOT_TAKEN');
                            if (pbSn && pbSn.exists) tx.set(oldPb, bkPb(((pbSn.data().list) || []).filter(x => x && x.d >= localDay()).map(x => x.t === initial.pbTok ? { ...x, d: base.date } : x).slice(-BK_MAX_PER_PHONE)));
                            if (sid !== oldSid) { const sRef = db.collection('booked_slots').doc(sid); tx.set(sRef, { branchId: base.branchId, doctorId: base.doctorId, date: base.date, time: base.time, at: Date.now(), appId: initial.id }); }
                            tx.update(appRef, { ...base, ...ch });
                        });
                        onDone({ ...initial, ...base, branch });
                    } else {
                        const sRef = db.collection('booked_slots').doc(sid);
                        const pk = bkPhoneKey(base.phone);
                        if (pk.length < 10) throw new Error('BAD_PHONE');
                        const pbRef = db.collection('phone_book').doc(pk), tok = newCode() + newCode();
                        let res = null;
                        for (let i = 0; i < 5 && !res; i++) {
                            const code = newCode(), appRef = db.collection('appointments').doc(), bRef = db.collection('online_bookings').doc(code);
                            try {
                                await db.runTransaction(async tx => {
                                    const [bs, ss, pb] = await Promise.all([tx.get(bRef), tx.get(sRef), tx.get(pbRef)]);
                                    if (ss.exists) throw new Error('SLOT_TAKEN'); if (bs.exists) throw new Error('CODE_TAKEN');
                                    const list = ((pb.exists && pb.data().list) || []).filter(x => x && x.d >= localDay());
                                    if (list.length >= BK_MAX_PER_PHONE) throw new Error('LIMIT');
                                    tx.set(pbRef, bkPb([...list, { d: base.date, t: tok }]));
                                    tx.set(appRef, { ...base, phoneKey: pk, pbTok: tok, attrib: attribDoc(), bookingCode: code, source: 'online', status: 'unconfirmed', createdAt: new Date().toISOString() });
                                    tx.set(bRef, { appointmentId: appRef.id });
                                    tx.set(sRef, { branchId: base.branchId, doctorId: base.doctorId, date: base.date, time: base.time, at: Date.now(), appId: appRef.id });
                                });
                                res = { id: appRef.id, ...base, bookingCode: code };
                            } catch (err) { if (err.message !== 'CODE_TAKEN') throw err; }
                        }
                        if (!res) throw new Error('CODE_TAKEN');
                        addMyCode(res.bookingCode); neTrack('Lead', { branch: (branch && branch.name) || '' }, res.bookingCode); neCapi(res.bookingCode, base.phone); neGoogle(res.bookingCode);
                        onDone({ ...res, branch });
                    }
                } catch (err) {
                    console.error(err);
                    if (err.message === 'SLOT_TAKEN') { set({ time: '' }); alert('error', T('الموعد ده اتحجز حالاً، اختار وقت تاني', 'This slot was just booked, pick another')); }
                    else if (err.message === 'GONE') alert('error', T('الحجز ده مبقاش موجود', 'This booking no longer exists'));
                    else if (err.message === 'LIMIT') alert('error', T('الرقم ده عليه ' + BK_MAX_PER_PHONE + ' حجز جايين بالفعل. تقدر تعدّل أو تلغي حجز منهم من "متابعة بالكود"، أو كلّمنا على تليفون الفرع.', 'This number already has ' + BK_MAX_PER_PHONE + ' upcoming bookings. Change or cancel one from "Track by code", or call the branch.'));
                    else if (err.message === 'BAD_PHONE') alert('error', T('رقم الموبايل مش صحيح — اكتبه كامل', 'Please enter a valid mobile number'));
                    else alert('error', T('حصل خطأ، اتأكد من النت وجرب تاني', 'Something went wrong, check your connection'));
                }
                setBusy(false); unlockSend();
            };

            return (
                <form onSubmit={submit} className="space-y-6">
                    {pub.hasDerma && <div className="grid grid-cols-2 gap-2">
                        {[['dental', '🦷', T('أسنان', 'Dental')], ['derma', '✨', T('جلدية وتجميل', 'Dermatology')]].map(([k, ic, l]) => <button key={k} type="button" onClick={() => switchDept(k)} className={`p-3 rounded-2xl border-2 font-black text-sm transition-all ${dept === k ? 'bg-gold-50 border-gold-500 text-gray-900' : 'bg-white border-gray-200 text-gray-500 hover:border-gold-300'}`}>{ic} {l}</button>)}
                        {dept === 'derma' && <p className="col-span-2 text-[11px] font-bold text-gold-700 bg-gold-50 rounded-xl px-3 py-2">{T('الجلدية متاحة في: ', 'Dermatology is available at: ')}{pub.dermaBranches.map(b => b.name).join('، ')}</p>}
                    </div>}
                    <div><Label n="1">{T('اختار الفرع', 'Choose a branch')}</Label><BranchPicker branches={pub.branches} value={f.branchId} onChange={id => set({ branchId: id, doctorId: '', time: '' })} /></div>
                    {branch && <BranchInfo b={branch} estimate={estimate ? estimate + T(' (تقريبي)', ' (approx.)') : ''} />}

                    {branch && pub.services.length > 0 && <div className="animate-fade-in">
                        <Label n="2">{T('محتاج إيه؟ (اختياري — تقدر تختار أكتر من خدمة)', 'What do you need? (optional — pick one or more)')}</Label>
                        <div className="space-y-3">{[...pub.specialties, { id: '', name: T('خدمات تانية', 'Other services') }].map(sp => { const list = pub.services.filter(s => (s.specialtyId || '') === sp.id || (sp.id === '' && !pub.specialties.some(x => x.id === s.specialtyId))); if (!list.length) return null; return (
                            <div key={sp.id || 'o'}><p className="text-[11px] font-black text-gray-400 mb-1.5">{sp.name}</p>
                                <div className="flex flex-wrap gap-2">{list.map(s => { const on = f.serviceIds.includes(s.id); return (
                                    <button key={s.id} type="button" onClick={() => toggleSvc(s.id)} title={s.note || ''} className={`text-right px-3 py-2 rounded-xl border-2 transition-all ${on ? 'bg-gold-50 border-gold-500' : 'bg-white border-gray-200 hover:border-gold-300'}`}>
                                        <span className="block text-xs font-black text-gray-800">{on ? '✓ ' : ''}{s.name}</span>
                                        <span className="block text-[10px] font-bold text-gold-700">{priceText(s)}{s.duration ? ' • ' + s.duration : ''}</span>
                                    </button>); })}</div></div>); })}</div>
                        {estimate && <div className="mt-3 bg-gold-50 border border-gold-200 rounded-2xl p-3 flex items-center justify-between gap-2"><span className="text-sm font-black text-gray-800">{T('التكلفة المتوقعة', 'Expected cost')}</span><span className="text-base font-black text-gold-700">{estimate}</span></div>}
                        {estimate && <p className="text-[10px] font-bold text-gray-400 mt-1">{T('السعر تقريبي وبيتحدد نهائياً بعد الكشف.', 'Approximate — final price is set after examination.')}</p>}
                    </div>}

                    {branch && <div className="animate-fade-in">
                        <Label n={pub.services.length ? '3' : '2'}>{T('اختار الدكتور', 'Choose your doctor')}</Label>
                        {specIds.length > 0 && !matched.length && <p className="text-xs font-bold text-amber-700 bg-amber-50 rounded-xl p-2.5 mb-2">{T('مفيش دكتور متحدد للخدمة دي في الفرع ده — تقدر تختار من دكاترة الفرع.', 'No doctor is set for this service here — choose any doctor in this branch.')}</p>}
                        {suggest.length === 0 ? <p className="text-sm font-bold text-gray-500">{T('مفيش دكاترة متاحين في الفرع ده حالياً.', 'No doctors available in this branch right now.')}</p> :
                        <div className="grid sm:grid-cols-2 gap-2">{suggest.map(({ d, n }) => { const on = f.doctorId === d.id; return (
                            <button key={d.id} type="button" onClick={() => set({ doctorId: d.id, time: '' })} className={`text-right p-3 rounded-2xl border-2 transition-all ${on ? 'bg-gold-50 border-gold-500' : 'bg-white border-gray-200 hover:border-gold-300'}`}>
                                <span className="flex items-center gap-2"><span className="w-9 h-9 rounded-full bg-gold-100 text-gold-700 font-black flex items-center justify-center shrink-0">{(d.name || '?').trim().charAt(0)}</span>
                                    <span className="min-w-0"><span className="block text-sm font-black text-gray-800 truncate">{T('د. ', 'Dr. ')}{d.name}</span>
                                        <span className="block text-[10px] font-bold text-gray-400 truncate">{(d.specs || []).map(specName).filter(Boolean).join('، ') || (dept === 'derma' ? T('جلدية', 'Dermatology') : T('طب أسنان عام', 'General dentistry'))}</span></span>
                                    {specIds.length > 0 && n > 0 && <span className="mr-auto text-[9px] font-black text-emerald-700 bg-emerald-50 rounded-md px-1.5 py-0.5 shrink-0">{T('مناسب للخدمة', 'Fits')}</span>}</span>
                            </button>); })}</div>}
                    </div>}

                    {f.doctorId && <div className="animate-fade-in">
                        <Label n={pub.services.length ? '4' : '3'}>{T('اليوم والوقت', 'Date & time')}</Label>
                        <input type="date" required value={f.date} min={today} onChange={e => set({ date: e.target.value, time: '' })} className={inp + ' mb-3'} />
                        {f.date && (off ? <p className="text-sm font-bold text-red-600 bg-red-50 p-3 rounded-xl text-center">{T('الدكتور غير متاح في اليوم ده — اختار يوم تاني أو دكتور تاني.', 'The doctor is not available on this day — pick another day or doctor.')}</p>
                            : slots.length ? <div className="grid grid-cols-3 sm:grid-cols-5 gap-2" dir="ltr">{slots.map(v => <button key={v} type="button" onClick={() => set({ time: v })} className={`py-2.5 rounded-xl text-xs font-black border-2 transition-all ${f.time === v ? 'bg-gold-500 text-white border-gold-500 shadow' : 'bg-white text-gray-600 border-gray-100 hover:border-gold-300'}`}>{fmtTime(v)}</button>)}</div>
                            : <p className="text-sm font-bold text-red-500 bg-red-50 p-3 rounded-xl text-center">{T('مفيش مواعيد متاحة في اليوم ده.', 'No available times on this day.')}</p>)}
                    </div>}

                    {f.time && <div className="animate-fade-in space-y-3">
                        <Label n={pub.services.length ? '5' : '4'}>{T('بياناتك', 'Your details')}</Label>
                        <input required maxLength={100} value={f.name} onChange={e => set({ name: e.target.value })} placeholder={T('الاسم بالكامل', 'Full name')} className={inp} />
                        <PhoneField cc={f.cc} num={f.phone} onCc={v => set({ cc: v })} onNum={v => set({ phone: v })} T={T} inp={inp} />
                        <button disabled={busy} className="w-full bg-gradient-to-r from-gold-600 to-gold-400 text-white font-black py-4 rounded-2xl shadow-lg text-lg disabled:opacity-60">{busy ? '...' : editing ? T('حفظ التعديل', 'Save changes') : T('تأكيد الحجز', 'Confirm booking')}</button>
                    </div>}
                </form>
            );
        }

        // ===================== استشارة أونلاين =====================
        function ConsultForm({ pub, onDone, alert }) {
            const [f, setF] = useState({ name: '', phone: '', cc: 'EG', branchId: '', specId: '', doctorId: '', question: '' });
            const [busy, setBusy] = useState(false);
            const set = p => setF(x => ({ ...x, ...p }));
            const docs = pub.doctors.filter(d => (!f.branchId || (d.branchIds || []).includes(f.branchId)) && (!f.specId || (d.specs || []).includes(f.specId)));
            const spec = pub.specialties.find(s => s.id === f.specId);
            const submit = async e => {
                e.preventDefault();
                if (!f.question.trim()) return alert('error', T('اكتب سؤالك', 'Write your question'));
                const fp = fullPhone(f.cc, f.phone); if (!fp) return alert('error', phoneErr(f.cc, T));
                if (!lockSend()) return; setBusy(true);
                const d = pub.doctors.find(x => x.id === f.doctorId);
                const targets = d ? [d.id] : docs.slice(0, 30).map(x => x.id);
                const data = { name: f.name.trim(), phone: fp, branchId: f.branchId, topic: spec ? spec.name : T('عام', 'General'), doctorId: d ? d.id : '', doctorName: d ? d.name : '', targets, question: f.question.trim(), status: 'new', createdAt: new Date().toISOString() };
                try {
                    let code = null;
                    for (let i = 0; i < 5 && !code; i++) {
                        const c = newCode(8), ref = db.collection('consults').doc(c);
                        try { await db.runTransaction(async tx => { if ((await tx.get(ref)).exists) throw new Error('TAKEN'); tx.set(ref, data); }); code = c; }
                        catch (err) { if (err.message !== 'TAKEN') throw err; }
                    }
                    if (!code) throw new Error('TAKEN');
                    addMyCode(code); neTrack('Contact', { content_category: 'consult' }, code);
                    onDone({ code, ...data });
                } catch (err) { console.error(err); alert('error', T('حصل خطأ، اتأكد من النت وجرب تاني', 'Something went wrong, check your connection')); }
                setBusy(false); unlockSend();
            };
            return (
                <form onSubmit={submit} className="space-y-6">
                    <p className="text-sm font-bold text-gray-500 leading-relaxed">{T('ابعت سؤالك لدكاترتنا مجاناً، والدكتور هيرد عليك في أقرب وقت. تقدر تتابع الرد بالكود اللي هيظهرلك.', 'Send your question to our doctors for free. Track the reply with the code you will get.')}</p>
                    <div><Label n="1">{T('الموضوع', 'Topic')}</Label>
                        <div className="flex flex-wrap gap-2">{[{ id: '', name: T('عام / مش متأكد', 'General / not sure') }, ...pub.specialties].map(s => <button key={s.id || 'g'} type="button" onClick={() => set({ specId: s.id, doctorId: '' })} className={`px-3.5 py-2 rounded-xl text-xs font-black border-2 ${f.specId === s.id ? 'bg-gold-500 text-white border-gold-500' : 'bg-white text-gray-700 border-gray-200'}`}>{s.name}</button>)}</div></div>
                    {pub.branches.length > 1 && <div><Label n="2">{T('الفرع الأقرب ليك (اختياري)', 'Nearest branch (optional)')}</Label>
                        <div className="flex flex-wrap gap-2"><button type="button" onClick={() => set({ branchId: '', doctorId: '' })} className={`px-4 py-2.5 rounded-xl text-sm font-black border-2 ${!f.branchId ? 'bg-gold-500 text-white border-gold-500' : 'bg-white text-gray-700 border-gray-200'}`}>{T('أي فرع', 'Any')}</button>
                            {pub.branches.map(b => <button key={b.id} type="button" onClick={() => set({ branchId: b.id, doctorId: '' })} className={`px-4 py-2.5 rounded-xl text-sm font-black border-2 ${f.branchId === b.id ? 'bg-gold-500 text-white border-gold-500' : 'bg-white text-gray-700 border-gray-200'}`}>{b.name}</button>)}</div></div>}
                    <div><Label n={pub.branches.length > 1 ? '3' : '2'}>{T('عايز تسأل دكتور معين؟', 'Ask a specific doctor?')}</Label>
                        <div className="grid sm:grid-cols-2 gap-2">
                            <button type="button" onClick={() => set({ doctorId: '' })} className={`text-right p-3 rounded-2xl border-2 text-sm font-black ${!f.doctorId ? 'bg-gold-50 border-gold-500' : 'bg-white border-gray-200'}`}>{T('أي دكتور مناسب', 'Any suitable doctor')}{docs.length ? <span className="block text-[10px] font-bold text-gray-400">{T('هيوصل لـ ', 'Goes to ')}{docs.length}{T(' دكتور', ' doctors')}</span> : null}</button>
                            {docs.map(d => <button key={d.id} type="button" onClick={() => set({ doctorId: d.id })} className={`text-right p-3 rounded-2xl border-2 text-sm font-black ${f.doctorId === d.id ? 'bg-gold-50 border-gold-500' : 'bg-white border-gray-200'}`}>{T('د. ', 'Dr. ')}{d.name}</button>)}
                        </div></div>
                    <div className="space-y-3"><Label n={pub.branches.length > 1 ? '4' : '3'}>{T('سؤالك', 'Your question')}</Label>
                        <textarea required rows="5" maxLength={2000} value={f.question} onChange={e => set({ question: e.target.value })} placeholder={T('اشرح المشكلة: فين بالظبط، من إمتى، فيه ألم ولا لأ...', 'Describe the issue: where, since when, any pain...')} className={inp} />
                        <input required maxLength={100} value={f.name} onChange={e => set({ name: e.target.value })} placeholder={T('الاسم', 'Name')} className={inp} />
                        <PhoneField cc={f.cc} num={f.phone} onCc={v => set({ cc: v })} onNum={v => set({ phone: v })} T={T} inp={inp} />
                        <button disabled={busy} className="w-full bg-gradient-to-r from-gold-600 to-gold-400 text-white font-black py-4 rounded-2xl shadow-lg text-lg disabled:opacity-60">{busy ? '...' : T('ابعت الاستشارة', 'Send question')}</button>
                    </div>
                </form>
            );
        }

        // ===================== متابعة بالكود =====================
        function Track({ pub, alert, onEdit, initialCode }) {
            const [code, setCode] = useState(initialCode || '');
            const [last4, setLast4] = useState('');
            const [res, setRes] = useState(null);
            const [busy, setBusy] = useState(false);
            const [err, setErr] = useState('');
            const look = async (e, c0) => {
                e && e.preventDefault(); setErr('');
                const c = (c0 || code).toUpperCase().trim();
                if (!/^[A-Z0-9]{3,12}$/.test(c)) { setErr(T('الكود غلط', 'Invalid code')); return; }
                // حماية بيانات المريض: لازم آخر 4 أرقام من الموبايل مع الكود (إلا لو الحجز اتعمل من نفس الجهاز)
                const mine = myCodes().includes(c), l4 = digits(last4);
                if (!mine && l4.length !== 4) { setErr(T('اكتب آخر 4 أرقام من رقم الموبايل اللي حجزت بيه', 'Enter the last 4 digits of your phone number')); return; }
                const phoneOk = d => mine || digits(d && d.phone).slice(-4) === l4;
                setBusy(true);
                try {
                    const bk = await db.collection('online_bookings').doc(c).get();
                    if (bk.exists) {
                        const ap = await db.collection('appointments').doc(bk.data().appointmentId).get();
                        if (!ap.exists) setErr(T('مفيش حجز بالكود ده', 'No booking with this code'));
                        else if (!phoneOk(ap.data())) setErr(T('الكود أو رقم الموبايل مش مطابقين', 'Code and phone don\'t match'));
                        else { addMyCode(c); setRes({ type: 'booking', id: ap.id, ...ap.data() }); }
                    } else {
                        const cs = await db.collection('consults').doc(c).get();
                        if (cs.exists && !phoneOk(cs.data())) setErr(T('الكود أو رقم الموبايل مش مطابقين', 'Code and phone don\'t match'));
                        else if (cs.exists) { addMyCode(c); setRes({ type: 'consult', id: cs.id, ...cs.data() }); }
                        else setErr(T('مفيش حجز ولا استشارة بالكود ده', 'Nothing found with this code'));
                    }
                } catch (x) { console.error(x); setErr(T('حصل خطأ في البحث', 'Search error')); }
                setBusy(false);
            };
            useEffect(() => { if (initialCode) look(null, initialCode); }, []);
            const cancel = async () => {
                if (!confirm(T('إلغاء الموعد نهائياً؟', 'Cancel this appointment?'))) return;
                setBusy(true);
                try {
                    const aRef = db.collection('appointments').doc(res.id), pbRef = res.pbTok && res.phoneKey ? db.collection('phone_book').doc(res.phoneKey) : null;
                    await db.runTransaction(async tx => {
                        const sn = pbRef ? await tx.get(pbRef) : null;
                        tx.update(aRef, { status: 'canceled', canceledAt: new Date().toISOString(), canceledBy: 'patient' });
                        // الحجز الملغي مبيتحسبش من حد الحجوزات
                        if (sn && sn.exists) tx.set(pbRef, bkPb((sn.data().list || []).filter(x => x && x.t !== res.pbTok && x.d >= localDay())));
                    });
                    setRes({ ...res, status: 'canceled' }); alert('success', T('اتلغى الموعد', 'Appointment canceled')); }
                catch (x) { console.error(x); alert('error', T('حصل خطأ في الإلغاء', 'Cancel failed')); }
                setBusy(false);
            };
            const b = res && pub.branches.find(x => x.id === res.branchId);
            return (
                <div className="space-y-5">
                    <form onSubmit={look} className="flex gap-2 flex-wrap"><input value={code} onChange={e => setCode(e.target.value)} placeholder={T('اكتب الكود', 'Enter your code')} dir="ltr" className={inp + ' text-center font-mono tracking-widest uppercase flex-1 min-w-0'} /><input value={last4} onChange={e => setLast4(e.target.value)} inputMode="numeric" maxLength={4} placeholder={T('آخر 4 أرقام', 'Last 4 digits')} dir="ltr" className={inp + ' text-center font-mono w-32 shrink-0'} /><button disabled={busy} className="bg-gray-900 text-white px-6 rounded-2xl font-black shrink-0">{busy ? '...' : T('بحث', 'Search')}</button></form>
                    {err && <p className="text-sm font-bold text-red-500 text-center">{err}</p>}
                    {res && res.type === 'booking' && <div className="bg-gray-50 rounded-2xl p-5 border border-gray-100 space-y-2 animate-fade-in">
                        <p className="font-black text-gray-900 text-lg">{res.patientName}</p>
                        <p className="text-sm font-bold text-gray-700">📅 {res.date} • {fmtTime(res.time)}</p>
                        <p className="text-sm font-bold text-gray-700">{T('د. ', 'Dr. ')}{res.doctorName}{b ? T(' • فرع ', ' • ') + b.name : ''}</p>
                        {res.service && <p className="text-sm font-bold text-gray-500">{res.service}</p>}
                        {res.estimate && <p className="text-sm font-black text-gold-700">{T('التكلفة المتوقعة: ', 'Expected cost: ')}{res.estimate}</p>}
                        {res.status === 'canceled' ? <p className="text-sm font-black text-red-600">{T('الحجز ده ملغي.', 'This booking is canceled.')}</p> :
                            <div className="flex gap-2 pt-2"><button type="button" onClick={() => onEdit(res)} className="flex-1 bg-gold-500 text-white py-3 rounded-xl font-black">{T('تعديل الموعد', 'Change')}</button><button type="button" disabled={busy} onClick={cancel} className="px-5 bg-red-50 text-red-600 border border-red-100 py-3 rounded-xl font-black">{T('إلغاء', 'Cancel')}</button></div>}
                    </div>}
                    {res && res.type === 'consult' && <div className="space-y-3 animate-fade-in">
                        <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100"><p className="text-[11px] font-black text-gray-400 mb-1">{T('سؤالك', 'Your question')} • {res.topic}</p><p className="text-sm font-bold text-gray-800 whitespace-pre-line">{res.question}</p></div>
                        {(res.replies || []).length ? res.replies.map((r, i) => <div key={i} className="bg-emerald-50 border border-emerald-100 rounded-2xl p-4"><p className="text-[11px] font-black text-emerald-700 mb-1">{T('رد ', 'Reply from ')}{r.by}</p><p className="text-sm font-bold text-gray-800 whitespace-pre-line">{r.text}</p></div>)
                            : <p className="text-sm font-bold text-amber-700 bg-amber-50 rounded-2xl p-4 text-center">{T('لسه مفيش رد — الدكتور هيرد عليك قريب. ارجع شوف بنفس الكود.', 'No reply yet — check back soon with the same code.')}</p>}
                    </div>}
                </div>
            );
        }

        // ===================== الصفحة =====================
        function App() {
            const pub = usePublicData();
            const [tab, setTab] = useState(['book', 'consult', 'track'].includes(QS.get('tab')) ? QS.get('tab') : 'book');
            const [done, setDone] = useState(null);
            const [editApp, setEditApp] = useState(null);
            const [msg, setMsg] = useState(null);
            const alert = (type, text) => setMsg({ type, text });
            // جوه الموقع: نبلّغ الصفحة الأم بطول المحتوى عشان الإطار يكبر ويصغر لوحده
            useEffect(() => {
                if (!EMBED || !window.parent || window.parent === window) return;
                const send = () => window.parent.postMessage({ type: 'ne-booking-height', h: document.documentElement.scrollHeight }, '*');
                const ro = new ResizeObserver(send); ro.observe(document.body); send();
                const onMsg = e => { if (e.data && e.data.type === 'ne-booking-tab' && ['book', 'consult', 'track'].includes(e.data.tab)) { setTab(e.data.tab); setDone(null); setEditApp(null); } };
                window.addEventListener('message', onMsg);
                return () => { ro.disconnect(); window.removeEventListener('message', onMsg); };
            }, []);
            const go = t => { setTab(t); setDone(null); setEditApp(null); };
            const TABS = [['book', T('حجز موعد', 'Book')], ['consult', T('استشارة أونلاين مجانية', 'Free online consultation')], ['track', T('متابعة بالكود', 'Track by code')]];
            return (
                <div className={EMBED ? 'p-1' : 'min-h-screen pb-12 px-4'}>
                    {!EMBED && <div className="text-center pt-8 mb-6"><img src="https://i.ibb.co/qLw7Tcqv/logo-Dr-shahenda-original.png" alt="New Era" className="mx-auto h-20 mb-3" /><h1 className="text-2xl font-black text-gray-800">NEW ERA DENTAL CENTER</h1></div>}
                    <div className={`w-full ${EMBED ? '' : 'max-w-3xl mx-auto'} bg-white rounded-[32px] shadow-[0_15px_50px_rgb(0,0,0,0.07)] border border-gray-100 p-5 sm:p-8`}>
                        <div className="flex bg-gray-100 p-1 rounded-2xl mb-6 overflow-x-auto">{TABS.map(([k, n]) => <button key={k} type="button" onClick={() => go(k)} className={`flex-1 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-black whitespace-nowrap transition-all ${tab === k ? 'bg-white shadow text-gold-600' : 'text-gray-500'}`}>{n}</button>)}</div>
                        {pub.status !== 'ok' && !pub.branches.length ? <p className={`text-center font-bold p-6 ${pub.status === 'loading' ? 'text-gray-400 animate-pulse' : 'text-gray-500'}`}>{pub.status === 'loading' ? T('جاري التحميل...', 'Loading...') : T('مش قادرين نوصل دلوقتي، بنحاول تاني...', 'Can\'t connect right now, retrying...')}</p>
                        : done ? <Done d={done} onBack={() => go(done.type === 'consult' ? 'consult' : 'book')} />
                        : tab === 'book' ? (editApp ? <><p className="text-sm font-black text-gold-700 mb-4">{T('تعديل الحجز ', 'Editing ')}#{editApp.bookingCode}</p><BookForm key={'e' + editApp.id} pub={pub} initial={editApp} alert={alert} onDone={d => setDone({ type: 'booking', edited: true, ...d })} /></>
                            : <BookForm key="new" pub={pub} alert={alert} onDone={d => setDone({ type: 'booking', ...d })} />)
                        : tab === 'consult' ? <ConsultForm pub={pub} alert={alert} onDone={d => setDone({ type: 'consult', ...d })} />
                        : <Track pub={pub} alert={alert} initialCode={QS.get('code') || ''} onEdit={a => { setEditApp(a); setTab('book'); }} />}
                    </div>
                    <p className="text-center text-[10px] font-bold text-gray-300 mt-3" dir="ltr">v{BOOKING_VERSION}</p>
                    {msg && <div className="fixed inset-0 bg-gray-900/50 z-50 flex items-center justify-center p-4" onClick={() => setMsg(null)}>
                        <div className="bg-white rounded-3xl p-6 max-w-sm w-full text-center animate-scale-in" onClick={e => e.stopPropagation()}>
                            <p className={`font-black text-lg mb-4 ${msg.type === 'error' ? 'text-red-600' : 'text-emerald-600'}`}>{msg.text}</p>
                            <button type="button" onClick={() => setMsg(null)} className="w-full bg-gray-900 text-white py-3 rounded-2xl font-black">{T('تمام', 'OK')}</button>
                        </div></div>}
                </div>
            );
        }

        function Done({ d, onBack }) {
            const consult = d.type === 'consult';
            const code = consult ? d.code : d.bookingCode;
            return (
                <div className="text-center space-y-5 animate-slide-up">
                    <div className="text-emerald-500 flex justify-center">{I.check(56)}</div>
                    <h2 className="text-2xl font-black text-gray-800">{consult ? T('استشارتك اتبعتت!', 'Question sent!') : d.edited ? T('اتعدل الحجز!', 'Booking updated!') : T('تم الحجز بنجاح!', 'Booked successfully!')}</h2>
                    {!consult && <div className="bg-gray-50 rounded-2xl p-5 text-right space-y-1.5 border border-gray-100">
                        <p className="font-black text-gray-900">{d.patientName}</p>
                        <p className="text-sm font-bold text-gray-700">📅 {d.date} • {fmtTime(d.time)}</p>
                        <p className="text-sm font-bold text-gray-700">{T('د. ', 'Dr. ')}{d.doctorName}{d.branch ? T(' • فرع ', ' • ') + d.branch.name : ''}</p>
                        {d.service && <p className="text-sm font-bold text-gray-500">{d.service}</p>}
                        {d.estimate && <p className="text-sm font-black text-gold-700">{T('التكلفة المتوقعة: ', 'Expected cost: ')}{d.estimate}</p>}
                        {d.branch && d.branch.address && <p className="text-xs font-bold text-gray-500">📍 {d.branch.address}</p>}
                    </div>}
                    {consult && <p className="text-sm font-bold text-gray-500">{T('الدكتور هيرد عليك في أقرب وقت. تابع الرد من تبويب "متابعة بالكود".', 'A doctor will reply soon. Check the reply from the "Track by code" tab.')}</p>}
                    <div className="bg-gold-50 border-2 border-dashed border-gold-400 rounded-2xl p-5">
                        <p className="text-xs font-black text-gold-700 mb-1">{consult ? T('كود الاستشارة', 'Your consultation code') : T('كود الحجز', 'Your booking code')}</p>
                        <p className="text-3xl font-black font-mono tracking-[0.25em] text-gray-900" dir="ltr">{code}</p>
                        <p className="text-[11px] font-bold text-gray-500 mt-2">{consult ? T('احتفظ بيه عشان تشوف رد الدكتور.', 'Keep it to see the doctor\'s reply.') : T('احتفظ بيه عشان تعدّل أو تلغي الموعد.', 'Keep it to change or cancel.')}</p>
                    </div>
                    <button type="button" onClick={onBack} className="w-full bg-gray-900 text-white py-3.5 rounded-2xl font-black">{T('رجوع', 'Back')}</button>
                </div>
            );
        }

        ReactDOM.createRoot(document.getElementById('root')).render(<App />);
