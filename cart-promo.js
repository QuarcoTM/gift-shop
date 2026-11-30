import { boundedFetch } from "./network.js?v=20261130-audit";
import { config } from "./site-config.js";

export function discountedAmount(gross, percent = 0) {
  const cents = Math.round(gross * 100);
  return (cents - Math.round(cents * percent / 100)) / 100;
}

export function promoPayable(gross,offer){
  if(!offer)return gross;
  if(offer.amount_off_eur!=null)return Math.max(0,Math.round(gross*100)-Math.round(Number(offer.amount_off_eur)*100))/100;
  return discountedAmount(gross,offer.percent_off);
}
export function renderPromoDiscount(gross, offer, formatPrice) {
  for (const row of document.querySelectorAll("[data-promo-discount]")) {
    row.hidden = !offer;
    row.querySelector("[data-applied-promo]").textContent = offer?.code || "";
    row.querySelector("[data-promo-saving]").textContent = offer
      ? "−" + formatPrice(gross - promoPayable(gross, offer)) : "";
  }
}

export function setupPromo({onChange, onChecking, isBusy, savedCode, getGross, isEligible}) {
  const promoForm = document.querySelector("#promo-form");
  const applyButton = Array.from(promoForm.elements).find(control => control.type === "submit");
  const input = document.querySelector("#promo-input");
  const remove = document.querySelector("#promo-remove");
  const errorMessage = document.querySelector("#promo-error");
  let checkingPromo = false;
  let active = null;
  function setPromo(offer, error = "") {
    input.value = offer?.code || input.value;
    active = offer;
    remove.hidden = !input.value;
    errorMessage.textContent = error;
    errorMessage.hidden = !error;
    onChange(offer);
  }
  async function apply(code) {
    if (checkingPromo || isBusy()) return;
    checkingPromo = true;
    onChecking(true);
    remove.disabled = true;
    input.disabled = true;
    applyButton.disabled = true;

    try {
      const response = await boundedFetch(config.supabaseUrl + "/rest/v1/rpc/gift_lookup_promo", {
        method: "POST", headers: {apikey: config.supabasePublishableKey, "Content-Type": "application/json"},
        body: JSON.stringify({p_code: code}), cache: "no-store"
      });
      if (!response.ok) throw Error();
      const offer = await response.json();
      const gross=getGross?.();
      if(offer&&gross!=null&&gross<Number(offer.min_subtotal_eur||0)){setPromo(null,"Минимална сума за кода: "+Number(offer.min_subtotal_eur).toFixed(2)+" €.");return;}
      if(offer?.category_id&&isEligible&&!isEligible(offer)){setPromo(null,"Кодът е само за подаръци от определена колекция.");return;}
      if (offer && typeof offer.code === "string" && ((Number.isInteger(offer.percent_off) && offer.percent_off>=1 && offer.percent_off<=100)||(offer.amount_off_eur!=null&&Number(offer.amount_off_eur)>0))) setPromo(offer);
      else setPromo(null, "Невалиден или изтекъл промокод.");
    } catch {
      errorMessage.textContent = "Не успяхме да проверим кода. Опитай отново.";
      errorMessage.hidden = false;
    } finally {
      checkingPromo = false;
      onChecking(false);
      remove.disabled = false;
      input.disabled = false;
      applyButton.disabled = false;
    }
  }
  input.addEventListener("input", () => {
    if (active) setPromo(null);
    remove.hidden = !input.value;
    errorMessage.hidden = true;
  });
  promoForm.addEventListener("submit", event => {
    event.preventDefault();
    apply(input.value.trim());
  });
  remove.addEventListener("click", () => {
    if (checkingPromo || isBusy()) return;
    input.value = "";
    setPromo(null);
    input.focus();
  });
  if (savedCode) {
    input.value = savedCode;
    apply(savedCode);
  }
  return setPromo;
}
