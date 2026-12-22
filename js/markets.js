/* Générateur de facture — marchés africains : pays, devise, TVA, identifiants fiscaux, Mobile Money.
   Les taux de TVA et les libellés sont indicatifs : chaque entreprise vérifie auprès de son administration fiscale. */
{
  const NF = window.NF;

  // Formes juridiques : droit OHADA (Afrique de l'Ouest et centrale) ou droit du Maghreb
  const FORMS_OHADA = ['', 'Entreprise individuelle', 'Entreprenant', 'SARL', 'SARLU', 'SA', 'SAS', 'SASU', 'SNC', 'SCOOPS (coopérative)', 'GIE', 'Association', 'ONG', 'Autre'];
  const FORMS_MAGHREB = ['', 'Personne physique / auto-entrepreneur', 'SARL', 'SARL AU', 'SA', 'SAS', 'SNC', 'Coopérative', 'Association', 'Autre'];
  const REGIMES_OHADA = ['', "Réel normal d'imposition", "Réel simplifié d'imposition", "Régime de l'entreprenant", 'Impôt synthétique / micro-entreprise', 'Association / ONG', 'Autre'];
  const REGIMES_MAGHREB = ['', 'Régime du bénéfice réel', 'Régime simplifié', 'Auto-entrepreneur / forfaitaire', 'Association', 'Autre'];

  // code: [nom, devise, TVA normale, TVA réduite, fuseau, indicatif, exemple de téléphone, capitale, NIF court, NIF long, exemple NIF, registre, exemple registre, Mobile Money, zone]
  const M = (name, cur, vat, reduced, tz, dial, tel, city, tax, taxLong, taxEx, reg, regEx, money, zone = 'ohada') =>
    ({ name, cur, vat, reduced, tz, dial, tel, city, tax, taxLong, taxEx, reg, regEx, money, zone });

  NF.MARKETS = {
    CI: M("Côte d'Ivoire", 'XOF', 18, 9, 'Africa/Abidjan', '+225', '+225 07 00 00 00 00', 'Abidjan', 'NCC', 'numéro de compte contribuable', '1234567 A', 'RCCM', 'CI-ABJ-2024-B-12345', ['Orange Money', 'MTN MoMo', 'Moov Money', 'Wave']),
    SN: M('Sénégal', 'XOF', 18, 10, 'Africa/Dakar', '+221', '+221 77 000 00 00', 'Dakar', 'NINEA', "numéro d'identification national des entreprises", '001234567 2G3', 'RCCM', 'SN-DKR-2024-B-1234', ['Wave', 'Orange Money', 'Free Money']),
    ML: M('Mali', 'XOF', 18, 5, 'Africa/Bamako', '+223', '+223 70 00 00 00', 'Bamako', 'NIF', "numéro d'identification fiscale", '084012345 N', 'RCCM', 'ML-BKO-2024-B-1234', ['Orange Money', 'Moov Money', 'Wave']),
    BF: M('Burkina Faso', 'XOF', 18, 10, 'Africa/Ouagadougou', '+226', '+226 70 00 00 00', 'Ouagadougou', 'IFU', 'identifiant financier unique', '00123456 A', 'RCCM', 'BF-OUA-01-2024-B12-00123', ['Orange Money', 'Moov Money', 'Wave']),
    BJ: M('Bénin', 'XOF', 18, null, 'Africa/Porto-Novo', '+229', '+229 01 97 00 00 00', 'Cotonou', 'IFU', 'identifiant fiscal unique', '3201234567890', 'RCCM', 'RB/COT/24 B 1234', ['MTN MoMo', 'Moov Money']),
    TG: M('Togo', 'XOF', 18, null, 'Africa/Lome', '+228', '+228 90 00 00 00', 'Lomé', 'NIF', "numéro d'identification fiscale", '1000123456', 'RCCM', 'TG-LFW-2024-B-1234', ['Flooz', 'T-Money']),
    NE: M('Niger', 'XOF', 19, null, 'Africa/Niamey', '+227', '+227 90 00 00 00', 'Niamey', 'NIF', "numéro d'identification fiscale", '12345/P', 'RCCM', 'NE-NIM-2024-B-1234', ['Orange Money', 'Airtel Money', 'Moov Money']),
    GW: M('Guinée-Bissau', 'XOF', 15, null, 'Africa/Bissau', '+245', '+245 955 00 00 00', 'Bissau', 'NIF', "numéro d'identification fiscale", '500123456', 'RCCM', 'GW-BSS-2024-B-123', ['Orange Money', 'MTN MoMo']),
    CM: M('Cameroun', 'XAF', 19.25, null, 'Africa/Douala', '+237', '+237 6 70 00 00 00', 'Douala', 'NIU', "numéro d'identifiant unique", 'M012345678901A', 'RCCM', 'RC/DLA/2024/B/1234', ['Orange Money', 'MTN MoMo']),
    GA: M('Gabon', 'XAF', 18, null, 'Africa/Libreville', '+241', '+241 06 00 00 00', 'Libreville', 'NIF', "numéro d'identification fiscale", '123456 A', 'RCCM', 'GA-LBV-01-2024-B12-00123', ['Airtel Money', 'Moov Money']),
    CG: M('Congo (Brazzaville)', 'XAF', 18.9, null, 'Africa/Brazzaville', '+242', '+242 06 000 00 00', 'Brazzaville', 'NIU', "numéro d'identifiant unique", 'M24000000000000A', 'RCCM', 'CG-BZV-01-2024-B12-00123', ['Airtel Money', 'MTN MoMo']),
    TD: M('Tchad', 'XAF', 18, null, 'Africa/Ndjamena', '+235', '+235 60 00 00 00', "N'Djamena", 'NIF', "numéro d'identification fiscale", '1234567-A', 'RCCM', 'TD-NDJ-2024-B-1234', ['Airtel Money', 'Moov Money']),
    CF: M('Centrafrique', 'XAF', 19, null, 'Africa/Bangui', '+236', '+236 70 00 00 00', 'Bangui', 'NIF', "numéro d'identification fiscale", '123456789', 'RCCM', 'CF-BGF-2024-B-1234', ['Orange Money', 'Moov Money']),
    GQ: M('Guinée équatoriale', 'XAF', 15, 6, 'Africa/Malabo', '+240', '+240 222 00 00 00', 'Malabo', 'NIF', "numéro d'identification fiscale", '123456789', 'RCCM', 'GQ-SSG-2024-B-123', ['Mobile Money']),
    GN: M('Guinée', 'GNF', 18, null, 'Africa/Conakry', '+224', '+224 620 00 00 00', 'Conakry', 'NIF', "numéro d'identification fiscale", '123456789', 'RCCM', 'GN.TCC.2024.B.12345', ['Orange Money', 'MTN MoMo']),
    CD: M('RD Congo', 'CDF', 16, null, 'Africa/Kinshasa', '+243', '+243 81 000 00 00', 'Kinshasa', 'NIF', "numéro d'impôt", 'A1234567B', 'RCCM', 'CD/KNG/RCCM/24-B-12345', ['M-Pesa', 'Orange Money', 'Airtel Money']),
    MR: M('Mauritanie', 'MRU', 16, null, 'Africa/Nouakchott', '+222', '+222 22 00 00 00', 'Nouakchott', 'NIF', "numéro d'identification fiscale", '12345678', 'RC', '12345/NKTT', ['Bankily', 'Masrvi', 'Sedad'], 'maghreb'),
    MA: M('Maroc', 'MAD', 20, 10, 'Africa/Casablanca', '+212', '+212 6 00 00 00 00', 'Casablanca', 'ICE', "identifiant commun de l'entreprise", '001234567000089', 'RC', '123456', ['Paiement mobile'], 'maghreb'),
    TN: M('Tunisie', 'TND', 19, null, 'Africa/Tunis', '+216', '+216 20 000 000', 'Tunis', 'MF', 'matricule fiscal', '1234567/A/M/000', 'RNE', 'B1234562024', ['Paiement mobile'], 'maghreb'),
    DZ: M('Algérie', 'DZD', 19, null, 'Africa/Algiers', '+213', '+213 5 50 00 00 00', 'Alger', 'NIF', "numéro d'identification fiscale", '099912345678901', 'RC', '16/00-1234567 B 24', ['BaridiMob'], 'maghreb'),
    MG: M('Madagascar', 'MGA', 20, null, 'Indian/Antananarivo', '+261', '+261 34 00 000 00', 'Antananarivo', 'NIF', "numéro d'identification fiscale", '1234567890', 'RCS', '2024 B 00123', ['Mvola', 'Orange Money', 'Airtel Money'], 'maghreb'),
    CV: M('Cap-Vert', 'CVE', 15, null, 'Atlantic/Cape_Verde', '+238', '+238 991 00 00', 'Praia', 'NIF', 'numéro d\'identification fiscale', '123456789', 'RC', '12345', ['Paiement mobile']),
    GM: M('Gambie', 'GMD', 15, null, 'Africa/Banjul', '+220', '+220 301 00 00', 'Banjul', 'TIN', 'numéro d\'identification fiscale', '1234567890', 'RC', '12345', ['Wave', 'Africell Money']),
    SL: M('Sierra Leone', 'SLE', 15, null, 'Africa/Freetown', '+232', '+232 76 000000', 'Freetown', 'TIN', 'numéro d\'identification fiscale', '1234567890', 'RC', '12345', ['Orange Money', 'Africell Money']),
    GH: M('Ghana', 'GHS', 15, null, 'Africa/Accra', '+233', '+233 24 000 0000', 'Accra', 'TIN', 'numéro d\'identification fiscale', 'C0001234567', 'RC', '12345', ['MTN MoMo', 'Telecel Cash', 'AirtelTigo Money']),
    LR: M('Libéria', 'LRD', 13, null, 'Africa/Monrovia', '+231', '+231 77 000 0000', 'Monrovia', 'TIN', 'numéro d\'identification fiscale', '1234567', 'RC', '12345', ['Orange Money', 'MTN MoMo']),
    NG: M('Nigeria', 'NGN', 7.5, null, 'Africa/Lagos', '+234', '+234 802 000 0000', 'Lagos', 'TIN', 'numéro d\'identification fiscale', '12345678-0001', 'RC', '12345', ['OPay', 'PalmPay', 'MTN MoMo']),
    BI: M('Burundi', 'BIF', 18, null, 'Africa/Bujumbura', '+257', '+257 79 000 000', 'Bujumbura', 'NIF', 'numéro d\'identification fiscale', '4000123456', 'RC', '12345', ['Lumicash', 'Ecocash']),
    SD: M('Soudan', 'SDG', 17, null, 'Africa/Khartoum', '+249', '+249 91 000 0000', 'Khartoum', 'TIN', 'numéro d\'identification fiscale', '1234567', 'RC', '12345', ['Bankak']),
    LY: M('Libye', 'LYD', 0, null, 'Africa/Tripoli', '+218', '+218 91 000 0000', 'Tripoli', 'TIN', 'numéro d\'identification fiscale', '1234567', 'RC', '12345', ['Paiement mobile'], 'maghreb'),
    EG: M('Égypte', 'EGP', 14, null, 'Africa/Cairo', '+20', '+20 10 0000 0000', 'Le Caire', 'TRN', 'numéro d\'enregistrement fiscal', '123-456-789', 'RC', '12345', ['Vodafone Cash', 'InstaPay'], 'maghreb'),
    RW: M('Rwanda', 'RWF', 18, null, 'Africa/Kigali', '+250', '+250 78 000 0000', 'Kigali', 'TIN', 'numéro d\'identification fiscale', '123456789', 'RC', '12345', ['MTN MoMo', 'Airtel Money']),
    KE: M('Kenya', 'KES', 16, null, 'Africa/Nairobi', '+254', '+254 712 000 000', 'Nairobi', 'PIN', 'numéro d\'identification fiscale (KRA)', 'A123456789B', 'RC', '12345', ['M-Pesa', 'Airtel Money']),
    TZ: M('Tanzanie', 'TZS', 18, null, 'Africa/Dar_es_Salaam', '+255', '+255 71 000 0000', 'Dar es Salaam', 'TIN', 'numéro d\'identification fiscale', '123-456-789', 'RC', '12345', ['M-Pesa', 'Tigo Pesa', 'Airtel Money']),
    UG: M('Ouganda', 'UGX', 18, null, 'Africa/Kampala', '+256', '+256 77 000 0000', 'Kampala', 'TIN', 'numéro d\'identification fiscale', '1000123456', 'RC', '12345', ['MTN MoMo', 'Airtel Money']),
    SS: M('Soudan du Sud', 'SSP', 18, null, 'Africa/Juba', '+211', '+211 92 000 0000', 'Djouba', 'TIN', 'numéro d\'identification fiscale', '1234567', 'RC', '12345', ['MTN MoMo']),
    ET: M('Éthiopie', 'ETB', 15, null, 'Africa/Addis_Ababa', '+251', '+251 91 000 0000', 'Addis-Abeba', 'TIN', 'numéro d\'identification fiscale', '0012345678', 'RC', '12345', ['Telebirr', 'CBE Birr']),
    MU: M('Île Maurice', 'MUR', 15, null, 'Indian/Mauritius', '+230', '+230 5 000 0000', 'Port-Louis', 'TAN', 'numéro de compte fiscal', '12345678', 'RC', '12345', ['Juice', 'my.t money']),
    SC: M('Seychelles', 'SCR', 15, null, 'Indian/Mahe', '+248', '+248 2 500 000', 'Victoria', 'TIN', 'numéro d\'identification fiscale', '1234567', 'RC', '12345', ['Paiement mobile']),
    MW: M('Malawi', 'MWK', 17.5, null, 'Africa/Blantyre', '+265', '+265 99 000 0000', 'Lilongwe', 'TPIN', 'numéro d\'identification fiscale', '12345678', 'RC', '12345', ['Airtel Money', 'TNM Mpamba']),
    MZ: M('Mozambique', 'MZN', 16, null, 'Africa/Maputo', '+258', '+258 84 000 0000', 'Maputo', 'NUIT', 'numéro unique d\'identification fiscale', '123456789', 'RC', '12345', ['M-Pesa', 'e-Mola']),
    ZM: M('Zambie', 'ZMW', 16, null, 'Africa/Lusaka', '+260', '+260 97 000 0000', 'Lusaka', 'TPIN', 'numéro d\'identification fiscale', '1001234567', 'RC', '12345', ['MTN MoMo', 'Airtel Money']),
    ZA: M('Afrique du Sud', 'ZAR', 15, null, 'Africa/Johannesburg', '+27', '+27 82 000 0000', 'Johannesburg', 'VAT', 'numéro de TVA', '4123456789', 'RC', '12345', ['Paiement mobile']),
    NA: M('Namibie', 'NAD', 15, null, 'Africa/Windhoek', '+264', '+264 81 000 0000', 'Windhoek', 'TIN', 'numéro d\'identification fiscale', '1234567', 'RC', '12345', ['Paiement mobile']),
    SZ: M('Eswatini', 'SZL', 15, null, 'Africa/Mbabane', '+268', '+268 7600 0000', 'Mbabane', 'TIN', 'numéro d\'identification fiscale', '1234567', 'RC', '12345', ['MTN MoMo']),
    LS: M('Lesotho', 'LSL', 15, null, 'Africa/Maseru', '+266', '+266 5000 0000', 'Maseru', 'TIN', 'numéro d\'identification fiscale', '1234567', 'RC', '12345', ['M-Pesa', 'EcoCash']),
    ZW: M('Zimbabwe', 'ZWG', 15, null, 'Africa/Harare', '+263', '+263 77 000 0000', 'Harare', 'BP', 'numéro de partenaire commercial (ZIMRA)', '1234567890', 'RC', '12345', ['EcoCash', 'OneMoney']),
    AO: M('Angola', 'AOA', 14, null, 'Africa/Luanda', '+244', '+244 923 000 000', 'Luanda', 'NIF', 'numéro d\'identification fiscale', '5000123456', 'RC', '12345', ['Unitel Money', 'Multicaixa Express']),
    BW: M('Botswana', 'BWP', 14, null, 'Africa/Gaborone', '+267', '+267 71 000 000', 'Gaborone', 'TIN', 'numéro d\'identification fiscale', 'C12345678901', 'RC', '12345', ['Orange Money', 'MyZaka']),
  };
  NF.DEFAULT_MARKET = 'CI';

  Object.entries(NF.MARKETS).forEach(([k, m]) => { m.code = k; });
  NF.market = code => NF.MARKETS[code || NF.state?.settings?.market || NF.DEFAULT_MARKET] || NF.MARKETS[NF.DEFAULT_MARKET];
  NF.marketCode = () => NF.MARKETS[NF.state?.settings?.market] ? NF.state.settings.market : NF.DEFAULT_MARKET;
  NF.marketList = () => Object.entries(NF.MARKETS).map(([k, m]) => [k, m.name]).sort((a, b) => a[1].localeCompare(b[1], 'fr'));
  NF.countryNames = () => [...NF.marketList().map(x => x[1]), 'France', 'Chine'];

  // Libellés des identifiants fiscaux du pays de l'entreprise
  NF.taxShort = () => NF.market().tax;
  NF.taxLabel = () => { const m = NF.market(); return m.tax + ' (' + m.taxLong + ')'; };
  NF.regShort = () => NF.market().reg;
  NF.forms = () => NF.market().zone === 'maghreb' ? FORMS_MAGHREB : FORMS_OHADA;
  NF.regimes = () => NF.market().zone === 'maghreb' ? REGIMES_MAGHREB : REGIMES_OHADA;

  // Modes de règlement : ceux du pays d'abord (Mobile Money), puis les modes courants
  const COMMON = ['Espèces', 'Virement bancaire', 'Chèque', 'Carte bancaire'];
  NF.methodsFor = code => { const m = NF.market(code); return [COMMON[0], ...m.money, ...COMMON.slice(1), 'Autre']; };
  // Tous les modes connus sur le continent : pour relire d'anciens documents d'un autre pays
  NF.allMethods = () => [...new Set(Object.values(NF.MARKETS).flatMap(m => m.money))];
  // Liste pour un menu : celle du pays + la valeur déjà enregistrée si elle est d'un autre pays
  NF.methodOptions = current => { const l = NF.methodsFor(); return current && !l.includes(current) ? [...l.slice(0, -1), current, 'Autre'] : l; };
  Object.defineProperty(NF, 'METHODS', { get: () => NF.methodsFor(), configurable: true });

  // Taux de TVA proposés
  NF.vatOptions = code => {
    const m = NF.market(code), o = [[String(m.vat), 'Taux normal (' + NF.num(m.vat, Number.isInteger(m.vat) ? 0 : 2) + ' %)']];
    (m.code === 'MA' ? [14, 10, 7] : m.reduced != null ? [m.reduced] : []).forEach(r => o.push([String(r), 'Taux réduit (' + r + ' %)']));
    o.push(['0', 'Exonéré (0 %)'], ['custom', 'Autre taux…']);
    return o;
  };
  NF.vatIsListed = (rate, code) => NF.vatOptions(code).some(([k]) => k !== 'custom' && +k === +rate);

  // Fuseaux horaires proposés : ceux des pays pris en charge, avec le décalage calculé par le navigateur
  NF.zones = () => {
    const seen = new Map();
    Object.values(NF.MARKETS).forEach(m => { if (!seen.has(m.tz)) seen.set(m.tz, m.city); });
    const off = tz => { try { return new Intl.DateTimeFormat('fr', { timeZone: tz, timeZoneName: 'longOffset' }).formatToParts(new Date()).find(p => p.type === 'timeZoneName')?.value.replace('UTC', 'GMT') || ''; } catch (e) { return ''; } };
    return [...seen].map(([tz, city]) => [tz, '(' + (off(tz) || 'GMT') + ') ' + city]).sort((a, b) => a[1].localeCompare(b[1]));
  };

  // Réglages de départ d'un pays (devise, TVA, fuseau, pays de l'entreprise)
  NF.marketDefaults = code => {
    const m = NF.market(code);
    return { currency: m.cur, vatEnabled: m.vat > 0, vatDefault: m.vat, timezone: m.tz, country: m.name, city: m.city };
  };
}
