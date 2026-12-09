var UNIVERSE_BADGE = {
  adaptive: "Adaptive",
  classic: "Classic",
  "autosar adaptive": "Adaptive",
  "autosar classic": "Classic"
};

function universeBadgeLabel(value) {
  var raw = String(value || "").trim();
  if (!raw) return "Adaptive";
  var mapped = UNIVERSE_BADGE[raw.toLowerCase()];
  if (mapped) return mapped;
  if (/^\[/.test(raw) && /\]$/.test(raw)) return raw.slice(1, -1);
  return raw;
}

function universeKey(value) {
  var label = universeBadgeLabel(value).toLowerCase();
  if (label === "classic") return "classic";
  if (label === "adaptive") return "adaptive";
  return String(value || "adaptive").toLowerCase();
}

function inspectorStereoList(data, dataLabel) {
  var list = Array.isArray(data.stereotypes) && data.stereotypes.length ? data.stereotypes : [data.stereotype];
  return list.filter(Boolean).map(function (value) {
    var label = dataLabel("stereo", value);
    return /^<<.*>>$/.test(value) && label !== value ? "<<" + label + ">>" : label;
  }).join(", ");
}

(function (root, factory) {
  if (typeof define === "function" && define.amd) {
    define([], factory);
  } else if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.ComponentInspector = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var DecisionEnvelope = {
    createDecisionEnvelope: function (payload) {
      payload = payload || {};
      return {
        schema: "component-curation-decision@v1",
        proposal_id: payload.proposal_id || "",
        target_canonical_id: payload.target_canonical_id || payload.target_component || "",
        baseline_digest: payload.baseline_digest || "",
        curator: {
          identity: payload.curator_id || ""
        },
        decision: {
          outcome: payload.outcome || (payload.decision && payload.decision.outcome) || "",
          rationale: payload.rationale || (payload.decision && payload.decision.rationale) || ""
        }
      };
    }
  };

  var CUTTLEFISH_STEREOTYPES = [
    "<<Application Software Component>>",
    "<<Sensor-Actuator Component>>",
    "<<Service Component>>",
    "<<ECU Abstraction Component>>",
    "<<Complex Device Driver>>",
    "<<Service Proxy / Adapter>>"
  ];

  // UNIVERSE_BADGE, universeBadgeLabel, universeKey moved to top level

  function createModal(t, onConfirm) {
    var overlay = document.createElement("div");
    overlay.className = "inspector-modal-overlay";
    overlay.style.position = "fixed";
    overlay.style.top = "0"; overlay.style.left = "0";
    overlay.style.width = "100%"; overlay.style.height = "100%";
    overlay.style.backgroundColor = "rgba(0,0,0,0.5)";
    overlay.style.zIndex = "9999";
    overlay.style.display = "flex";
    overlay.style.alignItems = "center";
    overlay.style.justifyContent = "center";

    var modal = document.createElement("div");
    modal.className = "inspector-modal";
    modal.style.backgroundColor = "#fff";
    modal.style.padding = "20px";
    modal.style.borderRadius = "4px";
    modal.style.minWidth = "300px";

    var h3 = document.createElement("h3");
    h3.textContent = t("inspector_delete_btn");
    modal.appendChild(h3);

    var p = document.createElement("p");
    p.textContent = t("inspector_action_rationale");
    modal.appendChild(p);

    var actionLabel = document.createElement("label");
    actionLabel.textContent = t("inspector_action");
    var actionSelect = document.createElement("select");
    actionSelect.className = "modal-action-select";
    var optDelete = document.createElement("option");
    optDelete.value = "delete_mapping";
    optDelete.textContent = t("inspector_delete_mapping");
    var optUnbind = document.createElement("option");
    optUnbind.value = "unbind_feature";
    optUnbind.textContent = t("inspector_unbind_feature");
    actionSelect.appendChild(optDelete);
    actionSelect.appendChild(optUnbind);
    actionLabel.appendChild(actionSelect);
    modal.appendChild(actionLabel);
    modal.appendChild(document.createElement("br"));
    modal.appendChild(document.createElement("br"));

    var rationaleInput = document.createElement("textarea");
    rationaleInput.className = "modal-rationale-input";
    rationaleInput.placeholder = t("inspector_rationale_placeholder");
    rationaleInput.rows = 3;
    rationaleInput.style.width = "100%";
    modal.appendChild(rationaleInput);

    var btnDiv = document.createElement("div");
    btnDiv.style.marginTop = "10px";
    btnDiv.style.textAlign = "right";

    var cancelBtn = document.createElement("button");
    cancelBtn.textContent = t("inspector_cancel");
    cancelBtn.style.marginRight = "10px";
    cancelBtn.onclick = function () {
      document.body.removeChild(overlay);
    };

    var confirmBtn = document.createElement("button");
    confirmBtn.textContent = t("inspector_confirm");
    confirmBtn.className = "btn-danger modal-confirm-btn";
    confirmBtn.onclick = function () {
      var rationale = rationaleInput.value.trim();
      if (!rationale) {
        alert(t("inspector_rationale_required"));
        return;
      }
      onConfirm(actionSelect.value, rationale);
      document.body.removeChild(overlay);
    };

    btnDiv.appendChild(cancelBtn);
    btnDiv.appendChild(confirmBtn);
    modal.appendChild(btnDiv);
    overlay.appendChild(modal);
    document.body.appendChild(overlay);
  }

  function createInspector(container, data, options) {
    options = options || {};
    data = data || {};
    var t = options.translate || function (key) { return key; };
    var dataLabel = options.dataLabel || function (_group, value) { return value; };
    var onDecision = options.onDecision || function (envelope) {
      var evt = new CustomEvent("curator-decision", { detail: envelope });
      if (typeof window !== "undefined") window.dispatchEvent(evt);
    };

    container.innerHTML = "";
    container.className = "component-inspector-panel slide-over";

    var header = document.createElement("header");
    var heading = document.createElement("h2");
    heading.textContent = t("inspector_title");
    header.appendChild(heading);

    var badge = document.createElement("span");
    badge.className = "universe-badge";
    badge.setAttribute("data-universe", universeKey(data.universe || data.universeBadge));
    badge.textContent = "[" + universeBadgeLabel(data.universeBadge || data.universe) + "]";
    header.appendChild(badge);
    container.appendChild(header);

    var propsPanel = document.createElement("div");
    propsPanel.className = "inspector-properties";

    var dl = document.createElement("dl");
    function addProp(term, value, id) {
      var dt = document.createElement("dt");
      dt.textContent = term;
      var dd = document.createElement("dd");
      if (id) dd.id = id;
      dd.textContent = value || t("inspector_not_available");
      dl.appendChild(dt);
      dl.appendChild(dd);
      return dd;
    }

    var records = data.mapped_requirements || data.sourceRequirements || data.records || [];
    if (!Array.isArray(records)) records = records ? [records] : [];
    var stereotype = inspectorStereoList(data, dataLabel);
    var attrs = data.attributes || {};

    addProp(t("inspector_identifier"), data.identifier || data.id);
    addProp(t("inspector_name"), data.name || data.label);
    addProp(t("universe"), universeBadgeLabel(data.universe || data.universeBadge));
    var stereotypeDd = addProp(t("inspector_stereotype"), stereotype, "inspector-stereotype-val");
    addProp(t("inspector_mapped_requirements"), records.join(", "));
    addProp(t("inspector_source_requirements"), records.join(", ") || attrs.url || "");
    addProp(t("inspector_implementation_source"), data.implementation_source || attrs.url);
    addProp(t("inspector_status"), dataLabel("curation", data.status || attrs.curation));
    if (attrs.kind) addProp(t("kind"), dataLabel("kind", attrs.kind));
    if (attrs.module) addProp(t("module"), dataLabel("module", attrs.module));

    propsPanel.appendChild(dl);
    container.appendChild(propsPanel);

    var stereoDiv = document.createElement("div");
    stereoDiv.className = "inspector-stereotype-selector";
    var stereoLabel = document.createElement("label");
    stereoLabel.textContent = t("inspector_change_stereotype");
    stereoDiv.appendChild(stereoLabel);
    var select = document.createElement("select");
    var defaultOpt = document.createElement("option");
    defaultOpt.value = "";
    defaultOpt.textContent = t("inspector_select");
    select.appendChild(defaultOpt);

    CUTTLEFISH_STEREOTYPES.forEach(function (st) {
      var opt = document.createElement("option");
      opt.value = st;
      opt.textContent = "<<" + dataLabel("stereo", st.slice(2, -2)) + ">>";
      select.appendChild(opt);
    });

    select.addEventListener("change", function (e) {
      if (e.target.value) {
        data.stereotype = e.target.value;
        stereotypeDd.textContent = "<<" + dataLabel("stereo", e.target.value.slice(2, -2)) + ">>";
        stereotypeDd.className = "badge-updated stereotype-badge";
      }
    });
    stereoLabel.appendChild(select);
    container.appendChild(stereoDiv);

    var curationDiv = document.createElement("div");
    curationDiv.className = "inspector-curation-actions";
    curationDiv.style.marginTop = "15px";

    function addActionBtn(label, outcome) {
      var btn = document.createElement("button");
      btn.textContent = label;
      btn.className = "btn-curation " + outcome;
      btn.style.marginRight = "5px";
      btn.addEventListener("click", function () {
        var rationale = prompt(t("inspector_decision_rationale", { action: label }));
        if (!rationale) return;
        var env = DecisionEnvelope.createDecisionEnvelope({
          proposal_id: data.identifier || data.id || "unknown",
          baseline_digest: data.baseline_digest || "000000",
          curator_id: options.curatorId || "inspector-user",
          outcome: outcome,
          rationale: rationale,
          target_canonical_id: data.identifier || data.id
        });
        onDecision(env);
      });
      curationDiv.appendChild(btn);
    }

    addActionBtn(t("inspector_accept"), "accept");
    addActionBtn(t("inspector_reject"), "reject");
    addActionBtn(t("inspector_request_revision"), "request_revision");
    container.appendChild(curationDiv);

    var deleteDiv = document.createElement("div");
    deleteDiv.className = "inspector-delete-actions";
    deleteDiv.style.marginTop = "20px";

    var deleteBtn = document.createElement("button");
    deleteBtn.textContent = t("inspector_delete_btn");
    deleteBtn.className = "btn-danger delete-unbind-btn";

    deleteBtn.addEventListener("click", function () {
      createModal(t, function (actionType, rationale) {
        var env = DecisionEnvelope.createDecisionEnvelope({
          proposal_id: data.identifier || data.id || "unknown",
          baseline_digest: data.baseline_digest || "000000",
          curator_id: options.curatorId || "inspector-user",
          outcome: actionType,
          rationale: rationale,
          target_canonical_id: data.identifier || data.id
        });
        onDecision(env);
      });
    });

    deleteDiv.appendChild(deleteBtn);
    container.appendChild(deleteDiv);

    return container;
  }

  return {
    CUTTLEFISH_STEREOTYPES: CUTTLEFISH_STEREOTYPES,
    UNIVERSE_BADGE: UNIVERSE_BADGE,
    universeBadgeLabel: universeBadgeLabel,
    createInspector: createInspector
  };
});
