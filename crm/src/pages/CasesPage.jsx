import React, { useCallback, useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  Filter,
  LoaderCircle,
  Plus,
  RefreshCw,
  Search,
  Pencil,
  Trash2,
  Save,
  X,
} from 'lucide-react';

import { apiRequest } from '../services/api.js';
import { CaseDetails } from './CaseDetails.jsx';

const SERVICE_OPTIONS = [
  ['PRIMARY_MORTGAGE', 'Бирламчи ипотека'],
  ['SECONDARY_MORTGAGE', 'Иккиламчи ипотека'],
  ['MICROLOAN', 'Микроқарз'],
  ['REALTOR_SERVICE', 'Риэлторлик хизмати'],
  ['SALE_PURCHASE', 'Олди-сотди'],
  ['CADASTRE_SERVICE', 'Кадастр хизмати'],
  ['APPRAISAL_SERVICE', 'Баҳолаш хизмати'],
  ['INVESTOR_PARTNERSHIP', 'Инвестор билан ҳамкорлик'],
  ['OTHER', 'Бошқа'],
];

const STATUS_OPTIONS = [
  ['', 'Барча ҳолатлар'],
  ['NEW', 'Янги'],
  ['DATA_COLLECTION', 'Маълумот тўпланмоқда'],
  ['BANK_REVIEW', 'Банк текширувида'],
  ['CLIENT_PREAPPROVED', 'Дастлабки тасдиқ'],
  ['OFFICE_VISIT', 'Офисга таклиф қилинган'],
  ['CONTRACT_PENDING', 'Шартнома тайёрланмоқда'],
  ['CONTRACT_SIGNED', 'Шартнома имзоланган'],
  ['ASSIGNED_TO_EXECUTOR', 'Ижрочига бириктирилган'],
  ['IN_EXECUTION', 'Ижрода'],
  ['PROPERTY_MONITORING', 'Объект кузатувида'],
  ['CREDIT_APPROVED', 'Кредит тасдиқланган'],
  ['CREDIT_ISSUED', 'Кредит ажратилган'],
  ['CLIENT_RECEIVED_FUNDS', 'Мижоз маблағни олган'],
  ['SERVICE_FEE_PAID', 'Хизмат ҳақи тўланган'],
  ['COMPLETED', 'Якунланган'],
  ['REJECTED', 'Рад этилган'],
];

const INITIAL_FORM = {
  fullName: '',
  phone: '',
  pinfl: '',
  passportSeries: '',
  passportNumber: '',
  birthDate: '',
  address: '',
  serviceType: 'SECONDARY_MORTGAGE',
  requestedAmount: '',
  creditServiceFee: '',
  bankName: '',
  nextAction: '',
  realtorDirection: 'SELL',
  propertyType: 'APARTMENT',
  propertyAddress: '',
  cadastralNumber: '',
  propertyPrice: '',
  realtorServiceFee: '',
  sellerFullName: '', sellerPhone: '', sellerPinfl: '', sellerPassportSeries: '', sellerPassportNumber: '', sellerAddress: '',
  salePropertyType: 'APARTMENT', salePropertyAddress: '', saleCadastreNumber: '', salePropertyArea: '', salePrice: '', saleServiceFee: '', saleServiceFeePayer: 'BUYER',
  saleDepositAmount: '', saleDepositPaidAt: '', saleDepositDeadline: '', salePenaltyAmount: '',
  investorInvestmentAmount: '',
  investorProfitShare: '',
  investorContractStart: '',
  investorContractEnd: '',
  investorNotes: '',
};

const REALTOR_DIRECTION_OPTIONS = [
  ['SELL', 'Уй сотиш'],
  ['BUY', 'Уй сотиб олиш'],
  ['RENT_OUT', 'Ижарага бериш'],
  ['RENT_IN', 'Ижарага олиш'],
  ['NOTARY_DOCUMENTS', 'Ҳужжатларни нотариусга тайёрлаш'],
  ['CADASTRE_ASSISTANCE', 'Кадастр хизматларини кўрсатишда ёрдам'],
  ['INHERITANCE_ASSISTANCE', 'Мерос ишларини расмийлаштиришда ёрдам'],
];

const PROPERTY_TYPE_OPTIONS = [
  ['APARTMENT', 'Квартира'],
  ['HOUSE', 'Ҳовли'],
  ['LAND', 'Ер'],
  ['COMMERCIAL', 'Нотурар жой'],
];

const getServiceOptions = (allowedServiceTypes) => {
  if (!Array.isArray(allowedServiceTypes) || allowedServiceTypes.length === 0) {
    return SERVICE_OPTIONS;
  }

  const allowed = new Set(allowedServiceTypes);
  return SERVICE_OPTIONS.filter(([value]) => allowed.has(value));
};

const serviceNames = Object.fromEntries(SERVICE_OPTIONS);
const statusNames = Object.fromEntries(STATUS_OPTIONS);

const SOURCE_LABELS = {
  TELEGRAM: 'Telegram',
  INSTAGRAM: 'Instagram',
  FACEBOOK: 'Facebook',
  DIRECT: 'Тўғридан-тўғри',
  CRM: 'CRM',
};

function getSourceLabel(source) {
  if (!source) {
    return 'CRM';
  }

  return SOURCE_LABELS[source] || source;
}

function getCampaignLabel(item) {
  if (!item?.campaign || item.campaign === 'direct') {
    return '';
  }

  return item.campaign;
}

function formatAmount(value) {
  if (value === null || value === undefined || value === '') {
    return '—';
  }

  const number = Number(value);

  if (!Number.isFinite(number)) {
    return String(value);
  }

  return `${new Intl.NumberFormat('uz-UZ').format(number)} сўм`;
}

function formatDate(value) {
  if (!value) {
    return '—';
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return '—';
  }

  return new Intl.DateTimeFormat('uz-UZ', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function getStatusClass(status) {
  if (status === 'COMPLETED') {
    return 'status-completed';
  }

  if (status === 'REJECTED' || status === 'CANCELLED') {
    return 'status-rejected';
  }

  if (
    status === 'IN_EXECUTION' ||
    status === 'ASSIGNED_TO_EXECUTOR' ||
    status === 'PROPERTY_MONITORING' ||
    status === 'CREDIT_ISSUED' ||
    status === 'CLIENT_RECEIVED_FUNDS' ||
    status === 'SERVICE_FEE_PAID'
  ) {
    return 'status-progress';
  }

  if (
    status === 'BANK_REVIEW' ||
    status === 'CLIENT_PREAPPROVED' ||
    status === 'CREDIT_APPROVED'
  ) {
    return 'status-review';
  }

  if (status === 'ARCHIVED') {
    return 'status-archived';
  }

  return 'status-new';
}

function NewCaseModal({ open, onClose, onCreated, allowedServiceTypes }) {
  const [form, setForm] = useState(INITIAL_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    if (open) {
      const options = getServiceOptions(allowedServiceTypes);
      const defaultServiceType =
        options.some(([value]) => value === INITIAL_FORM.serviceType)
          ? INITIAL_FORM.serviceType
          : options[0]?.[0] || 'REALTOR_SERVICE';

      setForm({
        ...INITIAL_FORM,
        serviceType: defaultServiceType,
      });
      setError('');
      setFieldErrors({});
    }
  }, [open, allowedServiceTypes]);

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !saving) {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [open, saving, onClose]);

  if (!open) {
    return null;
  }

  const updateField = (field, value) => {
    setForm((current) => {
      if (field === 'serviceType') {
        const next = {
          ...current,
          serviceType: value,
        };

        if (['REALTOR_SERVICE', 'SALE_PURCHASE', 'APPRAISAL_SERVICE', 'INVESTOR_PARTNERSHIP'].includes(value)) {
          next.bankName = '';
          next.requestedAmount = '';
          next.nextAction = '';
        }

        return next;
      }

      return {
        ...current,
        [field]: value,
      };
    });

    setFieldErrors((current) => ({
      ...current,
      [field]: undefined,
    }));

    setError('');
  };

  const submit = async (event) => {
    event.preventDefault();

    setSaving(true);
    setError('');
    setFieldErrors({});

    try {
      const isRealtorService = form.serviceType === 'REALTOR_SERVICE';
      const isSalePurchase = form.serviceType === 'SALE_PURCHASE';
      const isInvestorPartnership = form.serviceType === 'INVESTOR_PARTNERSHIP';
      const isAppraisalService = form.serviceType === 'APPRAISAL_SERVICE';

      const realtorDetails = isRealtorService
        ? [
            `Риэлторлик йўналиши: ${
              Object.fromEntries(REALTOR_DIRECTION_OPTIONS)[form.realtorDirection]
            }`,
            `Кўчмас мулк тури: ${
              Object.fromEntries(PROPERTY_TYPE_OPTIONS)[form.propertyType]
            }`,
            `Объект манзили: ${form.propertyAddress.trim() || '—'}`,
            `Кадастр рақами: ${form.cadastralNumber.trim() || '—'}`,
            `Объект нархи: ${
              form.propertyPrice
                ? `${form.propertyPrice.replace(/\s/g, '')} сўм`
                : '—'
            }`,
            `Риэлторлик хизмати ҳақи: ${
              form.realtorServiceFee
                ? `${form.realtorServiceFee.replace(/\s/g, '')} сўм`
                : '—'
            }`,
          ].join('\n')
        : form.nextAction.trim();

      const appraisalDetails = isAppraisalService
        ? [
            `Объект тури: ${Object.fromEntries(PROPERTY_TYPE_OPTIONS)[form.propertyType] || '—'}`,
            `Объект манзили: ${form.propertyAddress.trim() || '—'}`,
            `Кадастр рақами: ${form.cadastralNumber.trim() || '—'}`,
            `Баҳолаш мақсади: ${form.nextAction.trim() || '—'}`,
          ].join('\n')
        : '';

      const investorDetails = isInvestorPartnership
        ? [
            `Инвестиция суммаси: ${form.investorInvestmentAmount || '—'} сўм`,
            `Соф фойдадан инвестор улуши: ${form.investorProfitShare || '—'}%`,
            `Шартнома бошланиш санаси: ${form.investorContractStart || '—'}`,
            `Шартнома тугаш санаси: ${form.investorContractEnd || '—'}`,
            `Қўшимча изоҳ: ${form.investorNotes.trim() || '—'}`,
          ].join('\n')
        : '';

      const payload = {
        fullName: form.fullName.trim(),
        phone: form.phone.trim(),
        pinfl: form.pinfl.trim(),
        passportSeries: form.passportSeries.trim(),
        passportNumber: form.passportNumber.trim(),
        birthDate: form.birthDate || '',
        address: form.address.trim(),
        serviceType: form.serviceType,
        bankName: (isRealtorService || isSalePurchase || isAppraisalService || isInvestorPartnership) ? '' : form.bankName.trim(),
        nextAction: isSalePurchase
          ? 'Олди-сотди шартномасини тайёрлаш'
          : isInvestorPartnership
            ? investorDetails
            : isAppraisalService
              ? appraisalDetails
              : realtorDetails,
        sellerFullName: isSalePurchase ? form.sellerFullName.trim() : '',
        sellerPhone: isSalePurchase ? form.sellerPhone.trim() : '',
        sellerPinfl: isSalePurchase ? form.sellerPinfl.trim() : '',
        sellerPassportSeries: isSalePurchase ? form.sellerPassportSeries.trim() : '',
        sellerPassportNumber: isSalePurchase ? form.sellerPassportNumber.trim() : '',
        sellerAddress: isSalePurchase ? form.sellerAddress.trim() : '',
        salePropertyType: isSalePurchase ? form.salePropertyType : '',
        salePropertyAddress: isSalePurchase ? form.salePropertyAddress.trim() : '',
        saleCadastreNumber: isSalePurchase ? form.saleCadastreNumber.trim() : '',
        salePropertyArea: isSalePurchase && form.salePropertyArea ? form.salePropertyArea : null,
        saleServiceFeePayer: isSalePurchase ? form.saleServiceFeePayer : null,
        saleDepositAmount: isSalePurchase && form.saleDepositAmount
          ? form.saleDepositAmount.replace(/\s/g, '')
          : null,
        saleDepositPaidAt: isSalePurchase ? (form.saleDepositPaidAt || '') : '',
        saleDepositDeadline: isSalePurchase ? (form.saleDepositDeadline || '') : '',
        salePenaltyAmount: isSalePurchase && form.salePenaltyAmount ? form.salePenaltyAmount.replace(/\s/g, '') : null,

        requestedAmount: isSalePurchase
          ? (form.salePrice ? form.salePrice.replace(/\s/g, '') : null)
          : isInvestorPartnership
          ? (form.investorInvestmentAmount ? form.investorInvestmentAmount.replace(/\s/g, '') : null)
          : isRealtorService
          ? form.propertyPrice
            ? form.propertyPrice.replace(/\s/g, '')
            : null
          : form.requestedAmount
            ? form.requestedAmount.replace(/\s/g, '')
            : null,

        serviceFee: isSalePurchase
          ? (form.saleServiceFee ? form.saleServiceFee.replace(/\s/g, '') : null)
          : (isRealtorService || isAppraisalService)
          ? form.realtorServiceFee
            ? form.realtorServiceFee.replace(/\s/g, '')
            : null
          : ['PRIMARY_MORTGAGE', 'SECONDARY_MORTGAGE', 'MICROLOAN'].includes(form.serviceType) && form.creditServiceFee !== ''
          ? form.creditServiceFee : null,

        investorAmount: isInvestorPartnership && form.investorInvestmentAmount
          ? form.investorInvestmentAmount.replace(/\s/g, '')
          : null,
        investorProfitSharePercent: isInvestorPartnership && form.investorProfitShare
          ? form.investorProfitShare
          : null,
        investorContractStartDate: isInvestorPartnership
          ? (form.investorContractStart || '')
          : '',
        investorContractEndDate: isInvestorPartnership
          ? (form.investorContractEnd || '')
          : '',
        investorNotes: isInvestorPartnership ? form.investorNotes.trim() : '',
      };

      const data = await apiRequest('/cases', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      await onCreated?.(data.item);
      onClose();
    } catch (requestError) {
      const details = requestError.details || {};
      const firstFieldMessage = Object.values(details)
        .flat()
        .find(Boolean);

      setError(
        firstFieldMessage ||
        requestError.message ||
        'Мурожаатни сақлашда хато юз берди.'
      );

      setFieldErrors(details);
    } finally {
      setSaving(false);
    }
  };

  const closeFromBackdrop = (event) => {
    if (event.target === event.currentTarget && !saving) {
      onClose();
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={closeFromBackdrop}
    >
      <section
        className="case-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-case-title"
      >
        <div className="modal-header">
          <div>
            <span className="section-kicker">Янги маълумот</span>

            <h2 id="new-case-title">Янги мурожаат қўшиш</h2>

            <p>
              Мижоз ва хизмат маълумотларини тўлиқ киритинг.
            </p>
          </div>

          <button
            type="button"
            className="icon-button"
            onClick={onClose}
            disabled={saving}
            aria-label="Ойнани ёпиш"
          >
            <X size={21} />
          </button>
        </div>

        <form className="case-form" onSubmit={submit}>
          <div className="form-section">
            <div className="form-section-title">
              <strong>
                {form.serviceType === 'SALE_PURCHASE'
                  ? 'Харидор маълумотлари'
                  : 'Мижоз маълумотлари'}
              </strong>
              <span>
                {form.serviceType === 'SALE_PURCHASE'
                  ? 'Олди-сотди битими бўйича харидорнинг шахсий маълумотлари'
                  : 'Асосий шахсий маълумотлар'}
              </span>
            </div>

            <div className="form-grid">
              <label className="field field-wide">
                <span>Ф.И.Ш. *</span>

                <input
                  value={form.fullName}
                  onChange={(event) =>
                    updateField('fullName', event.target.value)
                  }
                  placeholder="Масалан: Каримов Муҳаммаджон"
                  autoFocus
                  disabled={saving}
                />

                {fieldErrors.fullName?.[0] ? (
                  <small>{fieldErrors.fullName[0]}</small>
                ) : null}
              </label>

              <label className="field">
                <span>Телефон рақами *</span>

                <input
                  value={form.phone}
                  onChange={(event) =>
                    updateField('phone', event.target.value)
                  }
                  placeholder="+998 90 123 45 67"
                  inputMode="tel"
                  disabled={saving}
                />

                {fieldErrors.phone?.[0] ? (
                  <small>{fieldErrors.phone[0]}</small>
                ) : null}
              </label>

              <label className="field">
                <span>ЖШШИР</span>

                <input
                  value={form.pinfl}
                  onChange={(event) =>
                    updateField(
                      'pinfl',
                      event.target.value.replace(/\D/g, '').slice(0, 14)
                    )
                  }
                  placeholder="14 та рақам"
                  inputMode="numeric"
                  disabled={saving}
                />

                {fieldErrors.pinfl?.[0] ? (
                  <small>{fieldErrors.pinfl[0]}</small>
                ) : null}
              </label>

              <label className="field">
                <span>Паспорт серияси</span>

                <input
                  value={form.passportSeries}
                  onChange={(event) =>
                    updateField(
                      'passportSeries',
                      event.target.value
                        .replace(/[^a-zA-Z]/g, '')
                        .toUpperCase()
                        .slice(0, 3)
                    )
                  }
                  placeholder="AA"
                  disabled={saving}
                />

                {fieldErrors.passportSeries?.[0] ? (
                  <small>{fieldErrors.passportSeries[0]}</small>
                ) : null}
              </label>

              <label className="field">
                <span>Паспорт рақами</span>

                <input
                  value={form.passportNumber}
                  onChange={(event) =>
                    updateField(
                      'passportNumber',
                      event.target.value
                        .replace(/\D/g, '')
                        .slice(0, 12)
                    )
                  }
                  placeholder="1234567"
                  inputMode="numeric"
                  disabled={saving}
                />

                {fieldErrors.passportNumber?.[0] ? (
                  <small>{fieldErrors.passportNumber[0]}</small>
                ) : null}
              </label>

              <label className="field">
                <span>Туғилган сана</span>

                <input
                  type="date"
                  value={form.birthDate}
                  onChange={(event) =>
                    updateField('birthDate', event.target.value)
                  }
                  disabled={saving}
                />

                {fieldErrors.birthDate?.[0] ? (
                  <small>{fieldErrors.birthDate[0]}</small>
                ) : null}
              </label>

              <label className="field field-wide">
                <span>Яшаш манзили</span>

                <input
                  value={form.address}
                  onChange={(event) =>
                    updateField('address', event.target.value)
                  }
                  placeholder="Вилоят, шаҳар, кўча ва уй рақами"
                  disabled={saving}
                />

                {fieldErrors.address?.[0] ? (
                  <small>{fieldErrors.address[0]}</small>
                ) : null}
              </label>
            </div>
          </div>

          <div className="form-section">
            <div className="form-section-title">
              <strong>Хизмат маълумотлари</strong>
              <span>
                {form.serviceType === 'REALTOR_SERVICE'
                  ? 'Риэлторлик хизмати ва объект маълумотлари'
                  : form.serviceType === 'SALE_PURCHASE'
                    ? 'Харидор, сотувчи ва кўчмас мулк битими маълумотлари'
                    : form.serviceType === 'INVESTOR_PARTNERSHIP'
                      ? 'Инвестор билан ҳамкорлик ва шартнома маълумотлари'
                      : 'Мурожаат мақсади ва сўралаётган маблағ'}
              </span>
            </div>

            <div className="form-grid">
              <label className="field">
                <span>Хизмат тури *</span>

                <select
                  value={form.serviceType}
                  onChange={(event) =>
                    updateField('serviceType', event.target.value)
                  }
                  disabled={saving}
                >
                  {getServiceOptions(allowedServiceTypes).map(([value, label]) => (
                    <option value={value} key={value}>
                      {label}
                    </option>
                  ))}
                </select>

                {fieldErrors.serviceType?.[0] ? (
                  <small>{fieldErrors.serviceType[0]}</small>
                ) : null}
              </label>

              {form.serviceType === 'REALTOR_SERVICE' ? (
                <>
                  <label className="field">
                    <span>Риэлторлик йўналиши *</span>
                    <select
                      value={form.realtorDirection}
                      onChange={(event) =>
                        updateField('realtorDirection', event.target.value)
                      }
                      disabled={saving}
                    >
                      {REALTOR_DIRECTION_OPTIONS.map(([value, label]) => (
                        <option value={value} key={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="field">
                    <span>Кўчмас мулк тури *</span>
                    <select
                      value={form.propertyType}
                      onChange={(event) =>
                        updateField('propertyType', event.target.value)
                      }
                      disabled={saving}
                    >
                      {PROPERTY_TYPE_OPTIONS.map(([value, label]) => (
                        <option value={value} key={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="field field-wide">
                    <span>Объект манзили</span>
                    <input
                      value={form.propertyAddress}
                      onChange={(event) =>
                        updateField('propertyAddress', event.target.value)
                      }
                      placeholder="Вилоят, шаҳар, туман, кўча ва уй рақами"
                      disabled={saving}
                    />
                  </label>

                  <label className="field">
                    <span>Кадастр рақами</span>
                    <input
                      value={form.cadastralNumber}
                      onChange={(event) =>
                        updateField('cadastralNumber', event.target.value)
                      }
                      placeholder="Масалан: 15:16:..."
                      disabled={saving}
                    />
                  </label>

                  <label className="field">
                    <span>Объект нархи</span>
                    <input
                      value={form.propertyPrice}
                      onChange={(event) =>
                        updateField(
                          'propertyPrice',
                          event.target.value.replace(/[^\d]/g, '')
                        )
                      }
                      placeholder="Масалан: 500000000"
                      inputMode="numeric"
                      disabled={saving}
                    />
                  </label>

                  <label className="field">
                    <span>Риэлторлик хизмати ҳақи</span>
                    <input
                      value={form.realtorServiceFee}
                      onChange={(event) =>
                        updateField(
                          'realtorServiceFee',
                          event.target.value.replace(/[^\d]/g, '')
                        )
                      }
                      placeholder="Масалан: 5000000"
                      inputMode="numeric"
                      disabled={saving}
                    />
                  </label>

                  <label className="field field-wide">
                    <span>Қўшимча маълумот</span>
                    <textarea
                      value={form.nextAction}
                      onChange={(event) =>
                        updateField('nextAction', event.target.value)
                      }
                      placeholder="Объект ёки мижоз талаби ҳақида қўшимча маълумот"
                      rows={3}
                      disabled={saving}
                    />
                  </label>
                </>
              ) : form.serviceType === 'SALE_PURCHASE' ? (
                <>
                  <div className="field field-wide"><strong>Сотувчи маълумотлари</strong></div>
                  <label className="field"><span>Сотувчи Ф.И.Ш. *</span><input value={form.sellerFullName} onChange={(e)=>updateField('sellerFullName',e.target.value)} disabled={saving}/></label>
                  <label className="field"><span>Сотувчи телефон *</span><input value={form.sellerPhone} onChange={(e)=>updateField('sellerPhone',e.target.value)} placeholder="+998..." disabled={saving}/></label>
                  <label className="field"><span>Сотувчи ЖШШИР</span><input value={form.sellerPinfl} onChange={(e)=>updateField('sellerPinfl',e.target.value.replace(/\D/g,'').slice(0,14))} inputMode="numeric" disabled={saving}/></label>
                  <label className="field"><span>Паспорт серияси</span><input value={form.sellerPassportSeries} onChange={(e)=>updateField('sellerPassportSeries',e.target.value.toUpperCase())} disabled={saving}/></label>
                  <label className="field"><span>Паспорт рақами</span><input value={form.sellerPassportNumber} onChange={(e)=>updateField('sellerPassportNumber',e.target.value)} disabled={saving}/></label>
                  <label className="field field-wide"><span>Сотувчи манзили</span><input value={form.sellerAddress} onChange={(e)=>updateField('sellerAddress',e.target.value)} disabled={saving}/></label>
                  <div className="field field-wide"><strong>Кўчмас мулк ва битим</strong></div>
                  <label className="field"><span>Мулк тури *</span><select value={form.salePropertyType} onChange={(e)=>updateField('salePropertyType',e.target.value)} disabled={saving}>{PROPERTY_TYPE_OPTIONS.map(([v,l])=><option value={v} key={v}>{l}</option>)}</select></label>
                  <label className="field"><span>Кадастр рақами *</span><input value={form.saleCadastreNumber} onChange={(e)=>updateField('saleCadastreNumber',e.target.value)} disabled={saving}/></label>
                  <label className="field field-wide"><span>Объект манзили *</span><input value={form.salePropertyAddress} onChange={(e)=>updateField('salePropertyAddress',e.target.value)} disabled={saving}/></label>
                  <label className="field"><span>Майдони, м²</span><input value={form.salePropertyArea} onChange={(e)=>updateField('salePropertyArea',e.target.value.replace(/[^\d.]/g,''))} inputMode="decimal" disabled={saving}/></label>
                  <label className="field"><span>Олди-сотди нархи *</span><input value={form.salePrice} onChange={(e)=>updateField('salePrice',e.target.value.replace(/\D/g,''))} inputMode="numeric" disabled={saving}/></label>

                  <div className="field field-wide"><strong>Закалат маълумотлари</strong></div>
                  <label className="field">
                    <span>Закалат суммаси *</span>
                    <input
                      value={form.saleDepositAmount}
                      onChange={(e) => updateField('saleDepositAmount', e.target.value.replace(/\D/g, ''))}
                      placeholder="Масалан: 10000000"
                      inputMode="numeric"
                      disabled={saving}
                    />
                    {fieldErrors.saleDepositAmount?.[0] ? <small>{fieldErrors.saleDepositAmount[0]}</small> : null}
                  </label>
                  <label className="field">
                    <span>Закалат берилган сана *</span>
                    <input
                      type="date"
                      value={form.saleDepositPaidAt}
                      onChange={(e) => updateField('saleDepositPaidAt', e.target.value)}
                      disabled={saving}
                    />
                    {fieldErrors.saleDepositPaidAt?.[0] ? <small>{fieldErrors.saleDepositPaidAt[0]}</small> : null}
                  </label>
                  <label className="field">
                    <span>Битимни расмийлаштиришнинг охирги санаси *</span>
                    <input
                      type="date"
                      value={form.saleDepositDeadline}
                      min={form.saleDepositPaidAt || undefined}
                      onChange={(e) => updateField('saleDepositDeadline', e.target.value)}
                      disabled={saving}
                    />
                    {fieldErrors.saleDepositDeadline?.[0] ? <small>{fieldErrors.saleDepositDeadline[0]}</small> : null}
                  </label>

                  <label className="field">
                    <span>Жарима суммаси (сўм)</span>
                    <input
                      value={form.salePenaltyAmount}
                      onChange={(e) => updateField('salePenaltyAmount', e.target.value.replace(/\D/g, ''))}
                      placeholder="Масалан: 5000000 (ихтиёрий)"
                      inputMode="numeric"
                      disabled={saving}
                    />
                    {fieldErrors.salePenaltyAmount?.[0] ? <small>{fieldErrors.salePenaltyAmount[0]}</small> : null}
                  </label>
                  <label className="field"><span>Риэлторлик хизмати ҳақи</span><input value={form.saleServiceFee} onChange={(e)=>updateField('saleServiceFee',e.target.value.replace(/\D/g,''))} inputMode="numeric" disabled={saving}/></label>
                  <label className="field"><span>Хизмат ҳақини ким тўлайди?</span><select value={form.saleServiceFeePayer} onChange={(e)=>updateField('saleServiceFeePayer',e.target.value)} disabled={saving}><option value="BUYER">Харидор</option><option value="SELLER">Сотувчи</option><option value="BOTH">Икки томон</option></select></label>

                  <div className="field field-wide" style={{ fontSize: '13px', lineHeight: 1.6 }}>
                    <strong>Шартномага автоматик киритиладиган шартлар:</strong> харидор битимдан қайтса берилган закалат қайтарилмайди; сотувчи битимдан қайтса олган закалатни икки баравар миқдорда қайтаради; битимдан қайтган тараф риэлторлик хизмати бўйича белгиланган харажатларни қоплайди. Суғуртага оид стандарт шартлар ҳам шартнома шаблонида автоматик кўрсатилади.
                  </div>
                </>
              ) : form.serviceType === 'APPRAISAL_SERVICE' ? (
                <>
                  <label className="field">
                    <span>Объект тури *</span>
                    <select value={form.propertyType} onChange={(e) => updateField('propertyType', e.target.value)} disabled={saving}>
                      {PROPERTY_TYPE_OPTIONS.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
                    </select>
                  </label>
                  <label className="field">
                    <span>Кадастр рақами</span>
                    <input value={form.cadastralNumber} onChange={(e) => updateField('cadastralNumber', e.target.value)} placeholder="Масалан: 15:16:..." disabled={saving} />
                  </label>
                  <label className="field field-wide">
                    <span>Объект манзили *</span>
                    <input value={form.propertyAddress} onChange={(e) => updateField('propertyAddress', e.target.value)} placeholder="Вилоят, шаҳар, туман, кўча ва уй рақами" disabled={saving} />
                  </label>
                  <label className="field">
                    <span>Хизмат ҳақи</span>
                    <input value={form.realtorServiceFee} onChange={(e) => updateField('realtorServiceFee', e.target.value.replace(/[^\d]/g, ''))} placeholder="Масалан: 500000" inputMode="numeric" disabled={saving} />
                  </label>
                  <label className="field field-wide">
                    <span>Баҳолаш мақсади</span>
                    <textarea value={form.nextAction} onChange={(e) => updateField('nextAction', e.target.value)} placeholder="Масалан: ипотека учун, олди-сотди учун" rows={3} disabled={saving} />
                  </label>
                </>
              ) : form.serviceType === 'INVESTOR_PARTNERSHIP' ? (
                <>
                  <div className="field field-wide">
                    <strong>Инвестор билан ҳамкорлик маълумотлари</strong>
                  </div>

                  <label className="field">
                    <span>Инвестиция суммаси *</span>
                    <input
                      value={form.investorInvestmentAmount}
                      onChange={(event) =>
                        updateField(
                          'investorInvestmentAmount',
                          event.target.value.replace(/\D/g, '')
                        )
                      }
                      placeholder="Масалан: 100000000"
                      inputMode="numeric"
                      disabled={saving}
                    />
                    {fieldErrors.investorInvestmentAmount?.[0] ? (
                      <small>{fieldErrors.investorInvestmentAmount[0]}</small>
                    ) : null}
                  </label>

                  <label className="field">
                    <span>Соф фойдадан инвестор улуши (%) *</span>
                    <input
                      value={form.investorProfitShare}
                      onChange={(event) => {
                        const value = event.target.value.replace(/[^\d.]/g, '');
                        updateField('investorProfitShare', value);
                      }}
                      placeholder="Масалан: 40"
                      inputMode="decimal"
                      disabled={saving}
                    />
                    {fieldErrors.investorProfitShare?.[0] ? (
                      <small>{fieldErrors.investorProfitShare[0]}</small>
                    ) : null}
                  </label>

                  <label className="field">
                    <span>Шартнома бошланиш санаси *</span>
                    <input
                      type="date"
                      value={form.investorContractStart}
                      onChange={(event) =>
                        updateField('investorContractStart', event.target.value)
                      }
                      disabled={saving}
                    />
                    {fieldErrors.investorContractStart?.[0] ? (
                      <small>{fieldErrors.investorContractStart[0]}</small>
                    ) : null}
                  </label>

                  <label className="field">
                    <span>Шартнома тугаш санаси *</span>
                    <input
                      type="date"
                      value={form.investorContractEnd}
                      min={form.investorContractStart || undefined}
                      onChange={(event) =>
                        updateField('investorContractEnd', event.target.value)
                      }
                      disabled={saving}
                    />
                    {fieldErrors.investorContractEnd?.[0] ? (
                      <small>{fieldErrors.investorContractEnd[0]}</small>
                    ) : null}
                  </label>

                  <label className="field field-wide">
                    <span>Қўшимча изоҳ</span>
                    <textarea
                      value={form.investorNotes}
                      onChange={(event) =>
                        updateField('investorNotes', event.target.value)
                      }
                      placeholder="Инвестиция шартлари ёки қўшимча келишувлар"
                      rows={3}
                      disabled={saving}
                    />
                  </label>

                  <div className="field field-wide" style={{ fontSize: '13px', lineHeight: 1.6 }}>
                    <strong>Шартнома тартиби:</strong> инвестор билан асосий ҳамкорлик шартномаси бир марта тузилади. Ҳамкорлик муддати давомида инвестор маблағи муайян битимда ишлатилганда, ўша битимдан чиққан соф фойданинг белгиланган улуши инвесторга ажратилади.
                  </div>
                </>
              ) : (
                <>
                  <label className="field">
                    <span>Сўралаётган сумма</span>
                    <input
                      value={form.requestedAmount}
                      onChange={(event) =>
                        updateField(
                          'requestedAmount',
                          event.target.value.replace(/[^\d]/g, '')
                        )
                      }
                      placeholder="Масалан: 300000000"
                      inputMode="numeric"
                      disabled={saving}
                    />
                  </label>

                  {['PRIMARY_MORTGAGE', 'SECONDARY_MORTGAGE', 'MICROLOAN'].includes(form.serviceType) && (
                    <label className="field">
                      <span>Хизмат ҳақи (сўм)</span>
                      <input value={form.creditServiceFee} onChange={(e) => updateField('creditServiceFee', e.target.value.replace(/[^\d]/g, ''))} inputMode="numeric" placeholder="Бўш қолса — автоматик 4,5%" disabled={saving}/>
                      <small>0 — бепул хизмат. Қўлда киритилган сумма банк таклифи танланганда сақланади.</small>
                    </label>
                  )}
                  <label className="field">
                    <span>Танланган банк</span>
                    <input
                      value={form.bankName}
                      onChange={(event) =>
                        updateField('bankName', event.target.value)
                      }
                      placeholder="Ҳозирча танланмаган"
                      disabled={saving}
                    />
                  </label>

                  <label className="field field-wide">
                    <span>Кейинги ҳаракат</span>
                    <textarea
                      value={form.nextAction}
                      onChange={(event) =>
                        updateField('nextAction', event.target.value)
                      }
                      placeholder="Масалан: паспорт маълумотларини текшириш"
                      rows={3}
                      disabled={saving}
                    />
                  </label>
                </>
              )}
            </div>
          </div>

          {error ? <div className="form-error">{error}</div> : null}

          <div className="modal-actions">
            <button
              type="button"
              className="secondary-button"
              onClick={onClose}
              disabled={saving}
            >
              Бекор қилиш
            </button>

            <button
              type="submit"
              className="primary modal-save"
              disabled={saving}
            >
              {saving ? (
                <>
                  <LoaderCircle className="spin" size={17} />
                  Сақланмоқда...
                </>
              ) : (
                <>
                  <Plus size={17} />
                  Мурожаатни сақлаш
                </>
              )}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}


function toDateInputValue(value) {
  if (!value) return '';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return '';
  }

  return date.toISOString().slice(0, 10);
}

function plainAmount(value) {
  if (value === null || value === undefined || value === '') {
    return '';
  }

  return String(value).replace(/\.00$/, '');
}

function EditCaseModal({
  item,
  onClose,
  onSaved,
  allowedServiceTypes,
}) {
  const [form, setForm] = useState(() => ({
    fullName: item?.applicant?.fullName || '',
    phone: item?.applicant?.phone || '',
    pinfl: item?.applicant?.pinfl || '',
    passportSeries: item?.applicant?.passportSeries || '',
    passportNumber: item?.applicant?.passportNumber || '',
    birthDate: toDateInputValue(item?.applicant?.birthDate),
    address: item?.applicant?.address || '',
    serviceType: item?.serviceType || 'SECONDARY_MORTGAGE',
    requestedAmount: plainAmount(item?.requestedAmount),
    serviceFee: plainAmount(item?.serviceFee),
    bankName: item?.bankName || '',
    nextAction: item?.nextAction || '',
  }));

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !saving) {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [saving, onClose]);

  const update = (field, value) => {
    setForm((current) => {
      if (field === 'serviceType') {
        const next = {
          ...current,
          serviceType: value,
        };

        const isMortgageService = [
          'PRIMARY_MORTGAGE',
          'SECONDARY_MORTGAGE',
          'MICROLOAN',
        ].includes(value);

        const usesRequestedAmount = [
          'PRIMARY_MORTGAGE',
          'SECONDARY_MORTGAGE',
          'MICROLOAN',
          'REALTOR_SERVICE',
          'SALE_PURCHASE',
          'INVESTOR_PARTNERSHIP',
        ].includes(value);

        const usesServiceFee = [
          'PRIMARY_MORTGAGE',
          'SECONDARY_MORTGAGE',
          'MICROLOAN',
          'REALTOR_SERVICE',
          'SALE_PURCHASE',
          'CADASTRE_SERVICE',
        ].includes(value);

        if (!isMortgageService) next.bankName = '';
        if (!usesRequestedAmount) next.requestedAmount = '';
        if (!usesServiceFee) next.serviceFee = '';

        return next;
      }

      return {
        ...current,
        [field]: value,
      };
    });

    setFieldErrors((current) => ({
      ...current,
      [field]: undefined,
    }));

    setError('');
  };

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setFieldErrors({});

    try {
      const isMortgageService = [
        'PRIMARY_MORTGAGE',
        'SECONDARY_MORTGAGE',
        'MICROLOAN',
      ].includes(form.serviceType);

      const usesRequestedAmount = [
        'PRIMARY_MORTGAGE',
        'SECONDARY_MORTGAGE',
        'MICROLOAN',
        'REALTOR_SERVICE',
        'SALE_PURCHASE',
        'INVESTOR_PARTNERSHIP',
      ].includes(form.serviceType);

      const usesServiceFee = [
        'PRIMARY_MORTGAGE',
        'SECONDARY_MORTGAGE',
        'MICROLOAN',
        'REALTOR_SERVICE',
        'SALE_PURCHASE',
        'CADASTRE_SERVICE',
      ].includes(form.serviceType);

      const data = await apiRequest(`/cases/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          fullName: form.fullName.trim(),
          phone: form.phone.trim(),
          pinfl: form.pinfl.trim(),
          passportSeries: form.passportSeries.trim(),
          passportNumber: form.passportNumber.trim(),
          birthDate: form.birthDate || '',
          address: form.address.trim(),
          serviceType: form.serviceType,
          requestedAmount:
            usesRequestedAmount && form.requestedAmount
              ? form.requestedAmount.replace(/\s/g, '')
              : null,
          serviceFee:
            usesServiceFee && form.serviceFee
              ? form.serviceFee.replace(/\s/g, '')
              : null,
          bankName: isMortgageService ? form.bankName.trim() : '',
          nextAction: form.nextAction.trim(),
        }),
      });

      await onSaved?.(data.item);
      onClose();
    } catch (requestError) {
      const details = requestError.details || {};
      const firstFieldMessage = Object.values(details)
        .flat()
        .find(Boolean);

      setFieldErrors(details);
      setError(
        firstFieldMessage ||
          requestError.message ||
          'Мурожаатни сақлашда хато юз берди.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (
          event.target === event.currentTarget &&
          !saving
        ) {
          onClose();
        }
      }}
    >
      <section
        className="case-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-case-title"
      >
        <div className="modal-header">
          <div>
            <span className="section-kicker">
              МУРОЖААТНИ ТАҲРИРЛАШ
            </span>
            <h2 id="edit-case-title">
              {item.displayId}
            </h2>
            <p>
              Нотўғри киритилган асосий маълумотларни тузатинг.
            </p>
          </div>

          <button
            type="button"
            className="icon-button"
            onClick={onClose}
            disabled={saving}
            aria-label="Ойнани ёпиш"
          >
            <X size={21} />
          </button>
        </div>

        <form className="case-form" onSubmit={submit}>
          <div className="form-section">
            <div className="form-section-title">
              <strong>Мижоз маълумотлари</strong>
              <span>Шахсий маълумотлар</span>
            </div>

            <div className="form-grid">
              <label className="field field-wide">
                <span>Ф.И.Ш. *</span>
                <input
                  value={form.fullName}
                  onChange={(event) =>
                    update('fullName', event.target.value)
                  }
                  disabled={saving}
                />
                {fieldErrors.fullName?.[0] ? (
                  <small>{fieldErrors.fullName[0]}</small>
                ) : null}
              </label>

              <label className="field">
                <span>Телефон *</span>
                <input
                  value={form.phone}
                  onChange={(event) =>
                    update('phone', event.target.value)
                  }
                  disabled={saving}
                />
                {fieldErrors.phone?.[0] ? (
                  <small>{fieldErrors.phone[0]}</small>
                ) : null}
              </label>

              <label className="field">
                <span>ЖШШИР</span>
                <input
                  value={form.pinfl}
                  onChange={(event) =>
                    update(
                      'pinfl',
                      event.target.value
                        .replace(/\D/g, '')
                        .slice(0, 14)
                    )
                  }
                  disabled={saving}
                />
                {fieldErrors.pinfl?.[0] ? (
                  <small>{fieldErrors.pinfl[0]}</small>
                ) : null}
              </label>

              <label className="field">
                <span>Паспорт серияси</span>
                <input
                  value={form.passportSeries}
                  onChange={(event) =>
                    update(
                      'passportSeries',
                      event.target.value
                        .replace(/[^a-zA-Z]/g, '')
                        .toUpperCase()
                        .slice(0, 3)
                    )
                  }
                  disabled={saving}
                />
              </label>

              <label className="field">
                <span>Паспорт рақами</span>
                <input
                  value={form.passportNumber}
                  onChange={(event) =>
                    update(
                      'passportNumber',
                      event.target.value
                        .replace(/\D/g, '')
                        .slice(0, 12)
                    )
                  }
                  disabled={saving}
                />
              </label>

              <label className="field">
                <span>Туғилган сана</span>
                <input
                  type="date"
                  value={form.birthDate}
                  onChange={(event) =>
                    update('birthDate', event.target.value)
                  }
                  disabled={saving}
                />
              </label>

              <label className="field field-wide">
                <span>Яшаш манзили</span>
                <input
                  value={form.address}
                  onChange={(event) =>
                    update('address', event.target.value)
                  }
                  disabled={saving}
                />
              </label>
            </div>
          </div>

          <div className="form-section">
            <div className="form-section-title">
              <strong>Мурожаат маълумотлари</strong>
              <span>
                {[
                  'PRIMARY_MORTGAGE',
                  'SECONDARY_MORTGAGE',
                  'MICROLOAN',
                ].includes(form.serviceType)
                  ? 'Хизмат тури, кредит суммаси, банк ва кейинги ҳаракат'
                  : form.serviceType === 'REALTOR_SERVICE'
                    ? 'Риэлторлик хизмати, объект нархи ва хизмат ҳақи'
                    : form.serviceType === 'SALE_PURCHASE'
                      ? 'Олди-сотди нархи ва риэлторлик хизмати ҳақи'
                      : form.serviceType === 'CADASTRE_SERVICE'
                        ? 'Кадастр хизмати ҳақи ва кейинги ҳаракат'
                        : form.serviceType === 'INVESTOR_PARTNERSHIP'
                          ? 'Инвестиция суммаси ва кейинги ҳаракат'
                          : 'Хизмат тури ва кейинги ҳаракат'}
              </span>
            </div>

            <div className="form-grid">
              <label className="field">
                <span>Хизмат тури *</span>
                <select
                  value={form.serviceType}
                  onChange={(event) =>
                    update('serviceType', event.target.value)
                  }
                  disabled={saving}
                >
                  {getServiceOptions(allowedServiceTypes).map(([value, label]) => (
                    <option value={value} key={value}>
                      {label}
                    </option>
                  ))}
                </select>
                {fieldErrors.serviceType?.[0] ? (
                  <small>{fieldErrors.serviceType[0]}</small>
                ) : null}
              </label>

              {[
                'PRIMARY_MORTGAGE',
                'SECONDARY_MORTGAGE',
                'MICROLOAN',
              ].includes(form.serviceType) ? (
                <>
                  <label className="field">
                    <span>Сўралаётган сумма</span>
                    <input
                      value={form.requestedAmount}
                      onChange={(event) =>
                        update(
                          'requestedAmount',
                          event.target.value.replace(/[^\d\s]/g, '')
                        )
                      }
                      inputMode="numeric"
                      disabled={saving}
                    />
                  </label>

                  <label className="field">
                    <span>Хизмат ҳақи (сўм)</span>
                    <input
                      placeholder="Бўш қолса — автоматик ҳисоблаш"
                      value={form.serviceFee}
                      onChange={(event) =>
                        update(
                          'serviceFee',
                          event.target.value.replace(/[^\d\s]/g, '')
                        )
                      }
                      inputMode="numeric"
                      disabled={saving}
                    />
                  </label>

                  <label className="field">
                    <span>Танланган банк</span>
                    <input
                      value={form.bankName}
                      onChange={(event) =>
                        update('bankName', event.target.value)
                      }
                      disabled={saving}
                    />
                  </label>
                </>
              ) : form.serviceType === 'REALTOR_SERVICE' ? (
                <>
                  <label className="field">
                    <span>Объект нархи</span>
                    <input
                      value={form.requestedAmount}
                      onChange={(event) =>
                        update(
                          'requestedAmount',
                          event.target.value.replace(/[^\d\s]/g, '')
                        )
                      }
                      inputMode="numeric"
                      disabled={saving}
                    />
                  </label>

                  <label className="field">
                    <span>Риэлторлик хизмати ҳақи</span>
                    <input
                      value={form.serviceFee}
                      onChange={(event) =>
                        update(
                          'serviceFee',
                          event.target.value.replace(/[^\d\s]/g, '')
                        )
                      }
                      inputMode="numeric"
                      disabled={saving}
                    />
                  </label>
                </>
              ) : form.serviceType === 'SALE_PURCHASE' ? (
                <>
                  <label className="field">
                    <span>Олди-сотди нархи</span>
                    <input
                      value={form.requestedAmount}
                      onChange={(event) =>
                        update(
                          'requestedAmount',
                          event.target.value.replace(/[^\d\s]/g, '')
                        )
                      }
                      inputMode="numeric"
                      disabled={saving}
                    />
                  </label>

                  <label className="field">
                    <span>Риэлторлик хизмати ҳақи</span>
                    <input
                      value={form.serviceFee}
                      onChange={(event) =>
                        update(
                          'serviceFee',
                          event.target.value.replace(/[^\d\s]/g, '')
                        )
                      }
                      inputMode="numeric"
                      disabled={saving}
                    />
                  </label>
                </>
              ) : form.serviceType === 'CADASTRE_SERVICE' ? (
                <label className="field">
                  <span>Хизмат ҳақи</span>
                  <input
                    value={form.serviceFee}
                    onChange={(event) =>
                      update(
                        'serviceFee',
                        event.target.value.replace(/[^\d\s]/g, '')
                      )
                    }
                    inputMode="numeric"
                    disabled={saving}
                  />
                </label>
              ) : form.serviceType === 'APPRAISAL_SERVICE' ? (
                <>
                  <label className="field">
                    <span>Объект тури *</span>
                    <select value={form.propertyType} onChange={(e) => updateField('propertyType', e.target.value)} disabled={saving}>
                      {PROPERTY_TYPE_OPTIONS.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
                    </select>
                  </label>
                  <label className="field">
                    <span>Кадастр рақами</span>
                    <input value={form.cadastralNumber} onChange={(e) => updateField('cadastralNumber', e.target.value)} placeholder="Масалан: 15:16:..." disabled={saving} />
                  </label>
                  <label className="field field-wide">
                    <span>Объект манзили *</span>
                    <input value={form.propertyAddress} onChange={(e) => updateField('propertyAddress', e.target.value)} placeholder="Вилоят, шаҳар, туман, кўча ва уй рақами" disabled={saving} />
                  </label>
                  <label className="field">
                    <span>Хизмат ҳақи</span>
                    <input value={form.realtorServiceFee} onChange={(e) => updateField('realtorServiceFee', e.target.value.replace(/[^\d]/g, ''))} placeholder="Масалан: 500000" inputMode="numeric" disabled={saving} />
                  </label>
                  <label className="field field-wide">
                    <span>Баҳолаш мақсади</span>
                    <textarea value={form.nextAction} onChange={(e) => updateField('nextAction', e.target.value)} placeholder="Масалан: ипотека учун, олди-сотди учун" rows={3} disabled={saving} />
                  </label>
                </>
              ) : form.serviceType === 'INVESTOR_PARTNERSHIP' ? (
                <label className="field">
                  <span>Инвестиция суммаси</span>
                  <input
                    value={form.requestedAmount}
                    onChange={(event) =>
                      update(
                        'requestedAmount',
                        event.target.value.replace(/[^\d\s]/g, '')
                      )
                    }
                    inputMode="numeric"
                    disabled={saving}
                  />
                </label>
              ) : null}

              <label className="field field-wide">
                <span>Кейинги ҳаракат</span>
                <textarea
                  value={form.nextAction}
                  onChange={(event) =>
                    update('nextAction', event.target.value)
                  }
                  disabled={saving}
                  rows={4}
                />
              </label>
            </div>
          </div>

          {error ? (
            <div className="form-error">{error}</div>
          ) : null}

          <div className="modal-actions">
            <button
              type="button"
              className="secondary"
              onClick={onClose}
              disabled={saving}
            >
              Бекор қилиш
            </button>

            <button
              type="submit"
              className="primary"
              disabled={saving}
            >
              {saving ? (
                <LoaderCircle className="spin" size={17} />
              ) : (
                <Save size={17} />
              )}
              Сақлаш
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export function CasesPage({
  openCreateSignal = 0,
  onStatsChange,
}) {
  const [items, setItems] = useState([]);

  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 1,
  });

  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [serviceType, setServiceType] = useState('');

  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [selectedCaseId, setSelectedCaseId] = useState(null);
  const [editingCase, setEditingCase] = useState(null);
  const [deletingCaseId, setDeletingCaseId] = useState(null);
  const [allowedServiceTypes, setAllowedServiceTypes] = useState(
    SERVICE_OPTIONS.map(([value]) => value)
  );
  const [branchAccess, setBranchAccess] = useState(null);

  useEffect(() => {
    let cancelled = false;

    apiRequest('/cases/capabilities')
      .then((data) => {
        if (cancelled) return;

        if (Array.isArray(data?.allowedServiceTypes) && data.allowedServiceTypes.length) {
          setAllowedServiceTypes(data.allowedServiceTypes);
        }
        setBranchAccess(data?.branch || null);
      })
      .catch((error) => {
        console.error('Филиал хизмат рухсатларини олишда хато:', error);
      });

    return () => {
      cancelled = true;
    };
  }, []);


  useEffect(() => {
    if (openCreateSignal > 0) {
      setSelectedCaseId(null);
      setModalOpen(true);
    }
  }, [openCreateSignal]);

  const loadCases = useCallback(async () => {
    setLoading(true);
    setPageError('');

    try {
      const params = new URLSearchParams({
        page: String(pagination.page),
        limit: String(pagination.limit),
      });

      if (search) {
        params.set('search', search);
      }

      if (status) {
        params.set('status', status);
      }

      if (serviceType) {
        params.set('serviceType', serviceType);
      }

      const data = await apiRequest(`/cases?${params.toString()}`);

      setItems(Array.isArray(data.items) ? data.items : []);

      setPagination((current) => ({
        ...current,
        ...(data.pagination || {}),
      }));
    } catch (requestError) {
      setPageError(
        requestError.message || 'Мурожаатларни юклаб бўлмади.'
      );

      if (requestError.status === 401) {
        window.location.reload();
      }
    } finally {
      setLoading(false);
    }
  }, [
    pagination.page,
    pagination.limit,
    search,
    status,
    serviceType,
  ]);

  const loadStats = useCallback(async () => {
    try {
      const data = await apiRequest('/cases/stats');
      onStatsChange?.(data.stats || {});
    } catch {
      // Статистикада хато бўлса ҳам мурожаатлар рўйхати ишлайверади.
    }
  }, [onStatsChange]);

  useEffect(() => {
    loadCases();
  }, [loadCases]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const applySearch = (event) => {
    event.preventDefault();

    setPagination((current) => ({
      ...current,
      page: 1,
    }));

    setSearch(searchInput.trim());
  };

  const clearFilters = () => {
    setSearchInput('');
    setSearch('');
    setStatus('');
    setServiceType('');

    setPagination((current) => ({
      ...current,
      page: 1,
    }));
  };

  const handleCreated = async () => {
    setPagination((current) => ({
      ...current,
      page: 1,
    }));

    await Promise.all([loadCases(), loadStats()]);
  };

  const handleCaseChanged = async () => {
    await Promise.all([loadCases(), loadStats()]);
  };


  const deleteCase = async (item) => {
    const confirmed = window.confirm(
      `${item.displayId} мурожаатини бутунлай ўчиришни тасдиқлайсизми?\n\nБу амални орқага қайтариб бўлмайди.`
    );

    if (!confirmed) {
      return;
    }

    const typed = window.prompt(
      `Хавфсизлик учун мурожаат рақамини киритинг:\n${item.displayId}`
    );

    if (typed?.trim() !== item.displayId) {
      if (typed !== null) {
        window.alert('Мурожаат рақами мос келмади. Ўчириш бекор қилинди.');
      }
      return;
    }

    setDeletingCaseId(item.id);
    setPageError('');

    try {
      await apiRequest(`/cases/${item.id}`, {
        method: 'DELETE',
      });

      await Promise.all([loadCases(), loadStats()]);
    } catch (requestError) {
      setPageError(
        requestError.message ||
          'Мурожаатни ўчиришда хато юз берди.'
      );
    } finally {
      setDeletingCaseId(null);
    }
  };

  const openCase = (caseId) => {
    setSelectedCaseId(caseId);
    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    });
  };

  if (selectedCaseId) {
    return (
      <CaseDetails
        caseId={selectedCaseId}
        onBack={() => setSelectedCaseId(null)}
        onChanged={handleCaseChanged}
      />
    );
  }

  return (
    <>
      <section className="cases-toolbar">
        <form className="cases-search" onSubmit={applySearch}>
          <Search size={19} />

          <input
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="ID, Ф.И.Ш., телефон, ЖШШИР ёки паспорт..."
            aria-label="Мурожаатларни қидириш"
          />

          <button type="submit">Қидириш</button>
        </form>

        <div className="case-filter">
          <Filter size={17} />

          <select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);

              setPagination((current) => ({
                ...current,
                page: 1,
              }));
            }}
            aria-label="Ҳолат бўйича фильтр"
          >
            {STATUS_OPTIONS.map(([value, label]) => (
              <option value={value} key={value || 'all-statuses'}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div className="case-filter">
          <select
            value={serviceType}
            onChange={(event) => {
              setServiceType(event.target.value);

              setPagination((current) => ({
                ...current,
                page: 1,
              }));
            }}
            aria-label="Хизмат тури бўйича фильтр"
          >
            <option value="">Барча хизматлар</option>

            {getServiceOptions(allowedServiceTypes).map(([value, label]) => (
              <option value={value} key={value}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          className="refresh-button"
          onClick={() => {
            loadCases();
            loadStats();
          }}
          title="Маълумотларни янгилаш"
          aria-label="Маълумотларни янгилаш"
        >
          <RefreshCw size={18} />
        </button>

        {(search || status || serviceType) && (
          <button
            type="button"
            className="clear-filter-button"
            onClick={clearFilters}
          >
            Тозалаш
          </button>
        )}
      </section>

      <section className="panel cases-panel">
        <div className="panel-head cases-panel-head">
          <div>
            <h2>Мурожаатлар рўйхати</h2>

            <p>
              Жами {pagination.total || 0} та мурожаат топилди.
            </p>
          </div>

          <button
            type="button"
            className="primary inline-create-button"
            onClick={() => setModalOpen(true)}
          >
            <Plus size={17} />
            Янги мурожаат
          </button>
        </div>

        {pageError ? (
          <div className="page-error">
            <strong>Маълумотларни олиб бўлмади</strong>

            <span>{pageError}</span>

            <button type="button" onClick={loadCases}>
              Қайта уриниш
            </button>
          </div>
        ) : loading ? (
          <div className="table-loader">
            <LoaderCircle className="spin" size={34} />

            <strong>Мурожаатлар юкланмоқда...</strong>
          </div>
        ) : items.length === 0 ? (
          <div className="empty">
            <FileText size={40} />

            <strong>Мурожаатлар топилмади</strong>

            <span>
              Янги мурожаат қўшинг ёки қидирув фильтрларини
              ўзгартиринг.
            </span>
          </div>
        ) : (
          <>
            <div className="table-scroll">
              <table className="cases-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Мижоз</th>
                    <th>Хизмат тури</th>
                    <th>Сумма</th>
                    <th>Манба</th>
                    <th>Ҳолати</th>
                    <th>Масъул ходим</th>
                    <th>Сана</th>
                    <th>Амаллар</th>
                  </tr>
                </thead>

                <tbody>
                  {items.map((item) => (
                    <tr
                      key={item.id}
                      className="clickable-case-row"
                      onClick={() => openCase(item.id)}
                      tabIndex={0}
                      role="button"
                      aria-label={`${item.displayId} мурожаатини очиш`}
                      onKeyDown={(event) => {
                        if (
                          event.key === 'Enter' ||
                          event.key === ' '
                        ) {
                          event.preventDefault();
                          openCase(item.id);
                        }
                      }}
                    >
                      <td>
                        <strong className="case-display-id">
                          {item.displayId}
                        </strong>
                      </td>

                      <td>
                        <div className="client-cell">
                          <strong>
                            {item.applicant?.fullName || '—'}
                          </strong>

                          <span>
                            {item.applicant?.phone || 'Телефон йўқ'}
                          </span>
                        </div>
                      </td>

                      <td>
                        {serviceNames[item.serviceType] ||
                          item.serviceType ||
                          '—'}
                      </td>

                      <td>
                        {formatAmount(item.requestedAmount)}
                      </td>

                      <td>
                        <div className="client-cell">
                          <strong>{getSourceLabel(item.source)}</strong>
                          <span>
                            {getCampaignLabel(item) ||
                              (item.startParameter
                                ? item.startParameter
                                : item.source
                                  ? '—'
                                  : 'Қўлда киритилган')}
                          </span>
                        </div>
                      </td>

                      <td>
                        <span
                          className={`status-badge ${getStatusClass(
                            item.status
                          )}`}
                        >
                          {statusNames[item.status] ||
                            item.status ||
                            '—'}
                        </span>
                      </td>

                      <td>
                        <div className="manager-cell">
                          <strong>
                            {item.executor?.fullName ||
                              item.receptionManager?.fullName ||
                              'Бириктирилмаган'}
                          </strong>

                          <span>
                            {item.executor
                              ? 'Ижрочи'
                              : item.receptionManager
                                ? 'Қабул менежери'
                                : '—'}
                          </span>
                        </div>
                      </td>

                      <td>{formatDate(item.createdAt)}</td>

                      <td
                        onClick={(event) => event.stopPropagation()}
                        onKeyDown={(event) => event.stopPropagation()}
                      >
                        <div
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 6,
                            minWidth: 118,
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => setEditingCase(item)}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: 6,
                              padding: '7px 10px',
                              borderRadius: 8,
                              border: '1px solid #93c5fd',
                              background: '#ffffff',
                              color: '#2563eb',
                              cursor: 'pointer',
                              fontWeight: 700,
                            }}
                          >
                            <Pencil size={14} />
                            Таҳрирлаш
                          </button>

                          <button
                            type="button"
                            onClick={() => deleteCase(item)}
                            disabled={deletingCaseId === item.id}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: 6,
                              padding: '7px 10px',
                              borderRadius: 8,
                              border: '1px solid #fca5a5',
                              background: '#ffffff',
                              color: '#dc2626',
                              cursor:
                                deletingCaseId === item.id
                                  ? 'wait'
                                  : 'pointer',
                              fontWeight: 700,
                              opacity:
                                deletingCaseId === item.id
                                  ? 0.6
                                  : 1,
                            }}
                          >
                            {deletingCaseId === item.id ? (
                              <LoaderCircle
                                className="spin"
                                size={14}
                              />
                            ) : (
                              <Trash2 size={14} />
                            )}
                            Ўчириш
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="table-footer">
              <span>
                {pagination.page}-саҳифа, жами{' '}
                {pagination.totalPages || 1} саҳифа
              </span>

              <div className="pagination-buttons">
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  onClick={() =>
                    setPagination((current) => ({
                      ...current,
                      page: Math.max(current.page - 1, 1),
                    }))
                  }
                >
                  <ChevronLeft size={17} />
                  Олдинги
                </button>

                <button
                  type="button"
                  disabled={
                    pagination.page >=
                    (pagination.totalPages || 1)
                  }
                  onClick={() =>
                    setPagination((current) => ({
                      ...current,
                      page: Math.min(
                        current.page + 1,
                        current.totalPages || 1
                      ),
                    }))
                  }
                >
                  Кейинги
                  <ChevronRight size={17} />
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      <NewCaseModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onCreated={handleCreated}
        allowedServiceTypes={allowedServiceTypes}
      />

      {editingCase ? (
        <EditCaseModal
          item={editingCase}
          onClose={() => setEditingCase(null)}
          onSaved={handleCaseChanged}
          allowedServiceTypes={allowedServiceTypes}
        />
      ) : null}
    </>
  );
}
