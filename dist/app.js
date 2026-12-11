(() => {
  // vendor/stimulus.js
  var EventListener = class {
    constructor(eventTarget, eventName, eventOptions) {
      this.eventTarget = eventTarget;
      this.eventName = eventName;
      this.eventOptions = eventOptions;
      this.unorderedBindings = /* @__PURE__ */ new Set();
    }
    connect() {
      this.eventTarget.addEventListener(this.eventName, this, this.eventOptions);
    }
    disconnect() {
      this.eventTarget.removeEventListener(this.eventName, this, this.eventOptions);
    }
    bindingConnected(binding) {
      this.unorderedBindings.add(binding);
    }
    bindingDisconnected(binding) {
      this.unorderedBindings.delete(binding);
    }
    handleEvent(event) {
      const extendedEvent = extendEvent(event);
      for (const binding of this.bindings) {
        if (extendedEvent.immediatePropagationStopped) {
          break;
        } else {
          binding.handleEvent(extendedEvent);
        }
      }
    }
    hasBindings() {
      return this.unorderedBindings.size > 0;
    }
    get bindings() {
      return Array.from(this.unorderedBindings).sort((left, right) => {
        const leftIndex = left.index, rightIndex = right.index;
        return leftIndex < rightIndex ? -1 : leftIndex > rightIndex ? 1 : 0;
      });
    }
  };
  function extendEvent(event) {
    if ("immediatePropagationStopped" in event) {
      return event;
    } else {
      const { stopImmediatePropagation } = event;
      return Object.assign(event, {
        immediatePropagationStopped: false,
        stopImmediatePropagation() {
          this.immediatePropagationStopped = true;
          stopImmediatePropagation.call(this);
        }
      });
    }
  }
  var Dispatcher = class {
    constructor(application2) {
      this.application = application2;
      this.eventListenerMaps = /* @__PURE__ */ new Map();
      this.started = false;
    }
    start() {
      if (!this.started) {
        this.started = true;
        this.eventListeners.forEach((eventListener) => eventListener.connect());
      }
    }
    stop() {
      if (this.started) {
        this.started = false;
        this.eventListeners.forEach((eventListener) => eventListener.disconnect());
      }
    }
    get eventListeners() {
      return Array.from(this.eventListenerMaps.values()).reduce((listeners, map) => listeners.concat(Array.from(map.values())), []);
    }
    bindingConnected(binding) {
      this.fetchEventListenerForBinding(binding).bindingConnected(binding);
    }
    bindingDisconnected(binding, clearEventListeners = false) {
      this.fetchEventListenerForBinding(binding).bindingDisconnected(binding);
      if (clearEventListeners)
        this.clearEventListenersForBinding(binding);
    }
    handleError(error2, message, detail = {}) {
      this.application.handleError(error2, `Error ${message}`, detail);
    }
    clearEventListenersForBinding(binding) {
      const eventListener = this.fetchEventListenerForBinding(binding);
      if (!eventListener.hasBindings()) {
        eventListener.disconnect();
        this.removeMappedEventListenerFor(binding);
      }
    }
    removeMappedEventListenerFor(binding) {
      const { eventTarget, eventName, eventOptions } = binding;
      const eventListenerMap = this.fetchEventListenerMapForEventTarget(eventTarget);
      const cacheKey = this.cacheKey(eventName, eventOptions);
      eventListenerMap.delete(cacheKey);
      if (eventListenerMap.size == 0)
        this.eventListenerMaps.delete(eventTarget);
    }
    fetchEventListenerForBinding(binding) {
      const { eventTarget, eventName, eventOptions } = binding;
      return this.fetchEventListener(eventTarget, eventName, eventOptions);
    }
    fetchEventListener(eventTarget, eventName, eventOptions) {
      const eventListenerMap = this.fetchEventListenerMapForEventTarget(eventTarget);
      const cacheKey = this.cacheKey(eventName, eventOptions);
      let eventListener = eventListenerMap.get(cacheKey);
      if (!eventListener) {
        eventListener = this.createEventListener(eventTarget, eventName, eventOptions);
        eventListenerMap.set(cacheKey, eventListener);
      }
      return eventListener;
    }
    createEventListener(eventTarget, eventName, eventOptions) {
      const eventListener = new EventListener(eventTarget, eventName, eventOptions);
      if (this.started) {
        eventListener.connect();
      }
      return eventListener;
    }
    fetchEventListenerMapForEventTarget(eventTarget) {
      let eventListenerMap = this.eventListenerMaps.get(eventTarget);
      if (!eventListenerMap) {
        eventListenerMap = /* @__PURE__ */ new Map();
        this.eventListenerMaps.set(eventTarget, eventListenerMap);
      }
      return eventListenerMap;
    }
    cacheKey(eventName, eventOptions) {
      const parts = [eventName];
      Object.keys(eventOptions).sort().forEach((key) => {
        parts.push(`${eventOptions[key] ? "" : "!"}${key}`);
      });
      return parts.join(":");
    }
  };
  var defaultActionDescriptorFilters = {
    stop({ event, value }) {
      if (value)
        event.stopPropagation();
      return true;
    },
    prevent({ event, value }) {
      if (value)
        event.preventDefault();
      return true;
    },
    self({ event, value, element }) {
      if (value) {
        return element === event.target;
      } else {
        return true;
      }
    }
  };
  var descriptorPattern = /^(?:(?:([^.]+?)\+)?(.+?)(?:\.(.+?))?(?:@(window|document))?->)?(.+?)(?:#([^:]+?))(?::(.+))?$/;
  function parseActionDescriptorString(descriptorString) {
    const source = descriptorString.trim();
    const matches = source.match(descriptorPattern) || [];
    let eventName = matches[2];
    let keyFilter = matches[3];
    if (keyFilter && !["keydown", "keyup", "keypress"].includes(eventName)) {
      eventName += `.${keyFilter}`;
      keyFilter = "";
    }
    return {
      eventTarget: parseEventTarget(matches[4]),
      eventName,
      eventOptions: matches[7] ? parseEventOptions(matches[7]) : {},
      identifier: matches[5],
      methodName: matches[6],
      keyFilter: matches[1] || keyFilter
    };
  }
  function parseEventTarget(eventTargetName) {
    if (eventTargetName == "window") {
      return window;
    } else if (eventTargetName == "document") {
      return document;
    }
  }
  function parseEventOptions(eventOptions) {
    return eventOptions.split(":").reduce((options, token) => Object.assign(options, { [token.replace(/^!/, "")]: !/^!/.test(token) }), {});
  }
  function stringifyEventTarget(eventTarget) {
    if (eventTarget == window) {
      return "window";
    } else if (eventTarget == document) {
      return "document";
    }
  }
  function camelize(value) {
    return value.replace(/(?:[_-])([a-z0-9])/g, (_, char) => char.toUpperCase());
  }
  function namespaceCamelize(value) {
    return camelize(value.replace(/--/g, "-").replace(/__/g, "_"));
  }
  function capitalize(value) {
    return value.charAt(0).toUpperCase() + value.slice(1);
  }
  function dasherize(value) {
    return value.replace(/([A-Z])/g, (_, char) => `-${char.toLowerCase()}`);
  }
  function tokenize(value) {
    return value.match(/[^\s]+/g) || [];
  }
  function isSomething(object) {
    return object !== null && object !== void 0;
  }
  function hasProperty(object, property) {
    return Object.prototype.hasOwnProperty.call(object, property);
  }
  var allModifiers = ["meta", "ctrl", "alt", "shift"];
  var Action = class {
    constructor(element, index, descriptor, schema) {
      this.element = element;
      this.index = index;
      this.eventTarget = descriptor.eventTarget || element;
      this.eventName = descriptor.eventName || getDefaultEventNameForElement(element) || error("missing event name");
      this.eventOptions = descriptor.eventOptions || {};
      this.identifier = descriptor.identifier || error("missing identifier");
      this.methodName = descriptor.methodName || error("missing method name");
      this.keyFilter = descriptor.keyFilter || "";
      this.schema = schema;
    }
    static forToken(token, schema) {
      return new this(token.element, token.index, parseActionDescriptorString(token.content), schema);
    }
    toString() {
      const eventFilter = this.keyFilter ? `.${this.keyFilter}` : "";
      const eventTarget = this.eventTargetName ? `@${this.eventTargetName}` : "";
      return `${this.eventName}${eventFilter}${eventTarget}->${this.identifier}#${this.methodName}`;
    }
    shouldIgnoreKeyboardEvent(event) {
      if (!this.keyFilter) {
        return false;
      }
      const filters = this.keyFilter.split("+");
      if (this.keyFilterDissatisfied(event, filters)) {
        return true;
      }
      const standardFilter = filters.filter((key) => !allModifiers.includes(key))[0];
      if (!standardFilter) {
        return false;
      }
      if (!hasProperty(this.keyMappings, standardFilter)) {
        error(`contains unknown key filter: ${this.keyFilter}`);
      }
      return this.keyMappings[standardFilter].toLowerCase() !== event.key.toLowerCase();
    }
    shouldIgnoreMouseEvent(event) {
      if (!this.keyFilter) {
        return false;
      }
      const filters = [this.keyFilter];
      if (this.keyFilterDissatisfied(event, filters)) {
        return true;
      }
      return false;
    }
    get params() {
      const params = {};
      const pattern = new RegExp(`^data-${this.identifier}-(.+)-param$`, "i");
      for (const { name, value } of Array.from(this.element.attributes)) {
        const match = name.match(pattern);
        const key = match && match[1];
        if (key) {
          params[camelize(key)] = typecast(value);
        }
      }
      return params;
    }
    get eventTargetName() {
      return stringifyEventTarget(this.eventTarget);
    }
    get keyMappings() {
      return this.schema.keyMappings;
    }
    keyFilterDissatisfied(event, filters) {
      const [meta, ctrl, alt, shift] = allModifiers.map((modifier) => filters.includes(modifier));
      return event.metaKey !== meta || event.ctrlKey !== ctrl || event.altKey !== alt || event.shiftKey !== shift;
    }
  };
  var defaultEventNames = {
    a: () => "click",
    button: () => "click",
    form: () => "submit",
    details: () => "toggle",
    input: (e) => e.getAttribute("type") == "submit" ? "click" : "input",
    select: () => "change",
    textarea: () => "input"
  };
  function getDefaultEventNameForElement(element) {
    const tagName = element.tagName.toLowerCase();
    if (tagName in defaultEventNames) {
      return defaultEventNames[tagName](element);
    }
  }
  function error(message) {
    throw new Error(message);
  }
  function typecast(value) {
    try {
      return JSON.parse(value);
    } catch (o_O) {
      return value;
    }
  }
  var Binding = class {
    constructor(context, action) {
      this.context = context;
      this.action = action;
    }
    get index() {
      return this.action.index;
    }
    get eventTarget() {
      return this.action.eventTarget;
    }
    get eventOptions() {
      return this.action.eventOptions;
    }
    get identifier() {
      return this.context.identifier;
    }
    handleEvent(event) {
      const actionEvent = this.prepareActionEvent(event);
      if (this.willBeInvokedByEvent(event) && this.applyEventModifiers(actionEvent)) {
        this.invokeWithEvent(actionEvent);
      }
    }
    get eventName() {
      return this.action.eventName;
    }
    get method() {
      const method = this.controller[this.methodName];
      if (typeof method == "function") {
        return method;
      }
      throw new Error(`Action "${this.action}" references undefined method "${this.methodName}"`);
    }
    applyEventModifiers(event) {
      const { element } = this.action;
      const { actionDescriptorFilters } = this.context.application;
      const { controller } = this.context;
      let passes = true;
      for (const [name, value] of Object.entries(this.eventOptions)) {
        if (name in actionDescriptorFilters) {
          const filter = actionDescriptorFilters[name];
          passes = passes && filter({ name, value, event, element, controller });
        } else {
          continue;
        }
      }
      return passes;
    }
    prepareActionEvent(event) {
      return Object.assign(event, { params: this.action.params });
    }
    invokeWithEvent(event) {
      const { target, currentTarget } = event;
      try {
        this.method.call(this.controller, event);
        this.context.logDebugActivity(this.methodName, { event, target, currentTarget, action: this.methodName });
      } catch (error2) {
        const { identifier, controller, element, index } = this;
        const detail = { identifier, controller, element, index, event };
        this.context.handleError(error2, `invoking action "${this.action}"`, detail);
      }
    }
    willBeInvokedByEvent(event) {
      const eventTarget = event.target;
      if (event instanceof KeyboardEvent && this.action.shouldIgnoreKeyboardEvent(event)) {
        return false;
      }
      if (event instanceof MouseEvent && this.action.shouldIgnoreMouseEvent(event)) {
        return false;
      }
      if (this.element === eventTarget) {
        return true;
      } else if (eventTarget instanceof Element && this.element.contains(eventTarget)) {
        return this.scope.containsElement(eventTarget);
      } else {
        return this.scope.containsElement(this.action.element);
      }
    }
    get controller() {
      return this.context.controller;
    }
    get methodName() {
      return this.action.methodName;
    }
    get element() {
      return this.scope.element;
    }
    get scope() {
      return this.context.scope;
    }
  };
  var ElementObserver = class {
    constructor(element, delegate) {
      this.mutationObserverInit = { attributes: true, childList: true, subtree: true };
      this.element = element;
      this.started = false;
      this.delegate = delegate;
      this.elements = /* @__PURE__ */ new Set();
      this.mutationObserver = new MutationObserver((mutations) => this.processMutations(mutations));
    }
    start() {
      if (!this.started) {
        this.started = true;
        this.mutationObserver.observe(this.element, this.mutationObserverInit);
        this.refresh();
      }
    }
    pause(callback) {
      if (this.started) {
        this.mutationObserver.disconnect();
        this.started = false;
      }
      callback();
      if (!this.started) {
        this.mutationObserver.observe(this.element, this.mutationObserverInit);
        this.started = true;
      }
    }
    stop() {
      if (this.started) {
        this.mutationObserver.takeRecords();
        this.mutationObserver.disconnect();
        this.started = false;
      }
    }
    refresh() {
      if (this.started) {
        const matches = new Set(this.matchElementsInTree());
        for (const element of Array.from(this.elements)) {
          if (!matches.has(element)) {
            this.removeElement(element);
          }
        }
        for (const element of Array.from(matches)) {
          this.addElement(element);
        }
      }
    }
    processMutations(mutations) {
      if (this.started) {
        for (const mutation of mutations) {
          this.processMutation(mutation);
        }
      }
    }
    processMutation(mutation) {
      if (mutation.type == "attributes") {
        this.processAttributeChange(mutation.target, mutation.attributeName);
      } else if (mutation.type == "childList") {
        this.processRemovedNodes(mutation.removedNodes);
        this.processAddedNodes(mutation.addedNodes);
      }
    }
    processAttributeChange(element, attributeName) {
      if (this.elements.has(element)) {
        if (this.delegate.elementAttributeChanged && this.matchElement(element)) {
          this.delegate.elementAttributeChanged(element, attributeName);
        } else {
          this.removeElement(element);
        }
      } else if (this.matchElement(element)) {
        this.addElement(element);
      }
    }
    processRemovedNodes(nodes) {
      for (const node of Array.from(nodes)) {
        const element = this.elementFromNode(node);
        if (element) {
          this.processTree(element, this.removeElement);
        }
      }
    }
    processAddedNodes(nodes) {
      for (const node of Array.from(nodes)) {
        const element = this.elementFromNode(node);
        if (element && this.elementIsActive(element)) {
          this.processTree(element, this.addElement);
        }
      }
    }
    matchElement(element) {
      return this.delegate.matchElement(element);
    }
    matchElementsInTree(tree = this.element) {
      return this.delegate.matchElementsInTree(tree);
    }
    processTree(tree, processor) {
      for (const element of this.matchElementsInTree(tree)) {
        processor.call(this, element);
      }
    }
    elementFromNode(node) {
      if (node.nodeType == Node.ELEMENT_NODE) {
        return node;
      }
    }
    elementIsActive(element) {
      if (element.isConnected != this.element.isConnected) {
        return false;
      } else {
        return this.element.contains(element);
      }
    }
    addElement(element) {
      if (!this.elements.has(element)) {
        if (this.elementIsActive(element)) {
          this.elements.add(element);
          if (this.delegate.elementMatched) {
            this.delegate.elementMatched(element);
          }
        }
      }
    }
    removeElement(element) {
      if (this.elements.has(element)) {
        this.elements.delete(element);
        if (this.delegate.elementUnmatched) {
          this.delegate.elementUnmatched(element);
        }
      }
    }
  };
  var AttributeObserver = class {
    constructor(element, attributeName, delegate) {
      this.attributeName = attributeName;
      this.delegate = delegate;
      this.elementObserver = new ElementObserver(element, this);
    }
    get element() {
      return this.elementObserver.element;
    }
    get selector() {
      return `[${this.attributeName}]`;
    }
    start() {
      this.elementObserver.start();
    }
    pause(callback) {
      this.elementObserver.pause(callback);
    }
    stop() {
      this.elementObserver.stop();
    }
    refresh() {
      this.elementObserver.refresh();
    }
    get started() {
      return this.elementObserver.started;
    }
    matchElement(element) {
      return element.hasAttribute(this.attributeName);
    }
    matchElementsInTree(tree) {
      const match = this.matchElement(tree) ? [tree] : [];
      const matches = Array.from(tree.querySelectorAll(this.selector));
      return match.concat(matches);
    }
    elementMatched(element) {
      if (this.delegate.elementMatchedAttribute) {
        this.delegate.elementMatchedAttribute(element, this.attributeName);
      }
    }
    elementUnmatched(element) {
      if (this.delegate.elementUnmatchedAttribute) {
        this.delegate.elementUnmatchedAttribute(element, this.attributeName);
      }
    }
    elementAttributeChanged(element, attributeName) {
      if (this.delegate.elementAttributeValueChanged && this.attributeName == attributeName) {
        this.delegate.elementAttributeValueChanged(element, attributeName);
      }
    }
  };
  function add(map, key, value) {
    fetch(map, key).add(value);
  }
  function del(map, key, value) {
    fetch(map, key).delete(value);
    prune(map, key);
  }
  function fetch(map, key) {
    let values = map.get(key);
    if (!values) {
      values = /* @__PURE__ */ new Set();
      map.set(key, values);
    }
    return values;
  }
  function prune(map, key) {
    const values = map.get(key);
    if (values != null && values.size == 0) {
      map.delete(key);
    }
  }
  var Multimap = class {
    constructor() {
      this.valuesByKey = /* @__PURE__ */ new Map();
    }
    get keys() {
      return Array.from(this.valuesByKey.keys());
    }
    get values() {
      const sets = Array.from(this.valuesByKey.values());
      return sets.reduce((values, set) => values.concat(Array.from(set)), []);
    }
    get size() {
      const sets = Array.from(this.valuesByKey.values());
      return sets.reduce((size, set) => size + set.size, 0);
    }
    add(key, value) {
      add(this.valuesByKey, key, value);
    }
    delete(key, value) {
      del(this.valuesByKey, key, value);
    }
    has(key, value) {
      const values = this.valuesByKey.get(key);
      return values != null && values.has(value);
    }
    hasKey(key) {
      return this.valuesByKey.has(key);
    }
    hasValue(value) {
      const sets = Array.from(this.valuesByKey.values());
      return sets.some((set) => set.has(value));
    }
    getValuesForKey(key) {
      const values = this.valuesByKey.get(key);
      return values ? Array.from(values) : [];
    }
    getKeysForValue(value) {
      return Array.from(this.valuesByKey).filter(([_key, values]) => values.has(value)).map(([key, _values]) => key);
    }
  };
  var SelectorObserver = class {
    constructor(element, selector, delegate, details) {
      this._selector = selector;
      this.details = details;
      this.elementObserver = new ElementObserver(element, this);
      this.delegate = delegate;
      this.matchesByElement = new Multimap();
    }
    get started() {
      return this.elementObserver.started;
    }
    get selector() {
      return this._selector;
    }
    set selector(selector) {
      this._selector = selector;
      this.refresh();
    }
    start() {
      this.elementObserver.start();
    }
    pause(callback) {
      this.elementObserver.pause(callback);
    }
    stop() {
      this.elementObserver.stop();
    }
    refresh() {
      this.elementObserver.refresh();
    }
    get element() {
      return this.elementObserver.element;
    }
    matchElement(element) {
      const { selector } = this;
      if (selector) {
        const matches = element.matches(selector);
        if (this.delegate.selectorMatchElement) {
          return matches && this.delegate.selectorMatchElement(element, this.details);
        }
        return matches;
      } else {
        return false;
      }
    }
    matchElementsInTree(tree) {
      const { selector } = this;
      if (selector) {
        const match = this.matchElement(tree) ? [tree] : [];
        const matches = Array.from(tree.querySelectorAll(selector)).filter((match2) => this.matchElement(match2));
        return match.concat(matches);
      } else {
        return [];
      }
    }
    elementMatched(element) {
      const { selector } = this;
      if (selector) {
        this.selectorMatched(element, selector);
      }
    }
    elementUnmatched(element) {
      const selectors = this.matchesByElement.getKeysForValue(element);
      for (const selector of selectors) {
        this.selectorUnmatched(element, selector);
      }
    }
    elementAttributeChanged(element, _attributeName) {
      const { selector } = this;
      if (selector) {
        const matches = this.matchElement(element);
        const matchedBefore = this.matchesByElement.has(selector, element);
        if (matches && !matchedBefore) {
          this.selectorMatched(element, selector);
        } else if (!matches && matchedBefore) {
          this.selectorUnmatched(element, selector);
        }
      }
    }
    selectorMatched(element, selector) {
      this.delegate.selectorMatched(element, selector, this.details);
      this.matchesByElement.add(selector, element);
    }
    selectorUnmatched(element, selector) {
      this.delegate.selectorUnmatched(element, selector, this.details);
      this.matchesByElement.delete(selector, element);
    }
  };
  var StringMapObserver = class {
    constructor(element, delegate) {
      this.element = element;
      this.delegate = delegate;
      this.started = false;
      this.stringMap = /* @__PURE__ */ new Map();
      this.mutationObserver = new MutationObserver((mutations) => this.processMutations(mutations));
    }
    start() {
      if (!this.started) {
        this.started = true;
        this.mutationObserver.observe(this.element, { attributes: true, attributeOldValue: true });
        this.refresh();
      }
    }
    stop() {
      if (this.started) {
        this.mutationObserver.takeRecords();
        this.mutationObserver.disconnect();
        this.started = false;
      }
    }
    refresh() {
      if (this.started) {
        for (const attributeName of this.knownAttributeNames) {
          this.refreshAttribute(attributeName, null);
        }
      }
    }
    processMutations(mutations) {
      if (this.started) {
        for (const mutation of mutations) {
          this.processMutation(mutation);
        }
      }
    }
    processMutation(mutation) {
      const attributeName = mutation.attributeName;
      if (attributeName) {
        this.refreshAttribute(attributeName, mutation.oldValue);
      }
    }
    refreshAttribute(attributeName, oldValue) {
      const key = this.delegate.getStringMapKeyForAttribute(attributeName);
      if (key != null) {
        if (!this.stringMap.has(attributeName)) {
          this.stringMapKeyAdded(key, attributeName);
        }
        const value = this.element.getAttribute(attributeName);
        if (this.stringMap.get(attributeName) != value) {
          this.stringMapValueChanged(value, key, oldValue);
        }
        if (value == null) {
          const oldValue2 = this.stringMap.get(attributeName);
          this.stringMap.delete(attributeName);
          if (oldValue2)
            this.stringMapKeyRemoved(key, attributeName, oldValue2);
        } else {
          this.stringMap.set(attributeName, value);
        }
      }
    }
    stringMapKeyAdded(key, attributeName) {
      if (this.delegate.stringMapKeyAdded) {
        this.delegate.stringMapKeyAdded(key, attributeName);
      }
    }
    stringMapValueChanged(value, key, oldValue) {
      if (this.delegate.stringMapValueChanged) {
        this.delegate.stringMapValueChanged(value, key, oldValue);
      }
    }
    stringMapKeyRemoved(key, attributeName, oldValue) {
      if (this.delegate.stringMapKeyRemoved) {
        this.delegate.stringMapKeyRemoved(key, attributeName, oldValue);
      }
    }
    get knownAttributeNames() {
      return Array.from(new Set(this.currentAttributeNames.concat(this.recordedAttributeNames)));
    }
    get currentAttributeNames() {
      return Array.from(this.element.attributes).map((attribute) => attribute.name);
    }
    get recordedAttributeNames() {
      return Array.from(this.stringMap.keys());
    }
  };
  var TokenListObserver = class {
    constructor(element, attributeName, delegate) {
      this.attributeObserver = new AttributeObserver(element, attributeName, this);
      this.delegate = delegate;
      this.tokensByElement = new Multimap();
    }
    get started() {
      return this.attributeObserver.started;
    }
    start() {
      this.attributeObserver.start();
    }
    pause(callback) {
      this.attributeObserver.pause(callback);
    }
    stop() {
      this.attributeObserver.stop();
    }
    refresh() {
      this.attributeObserver.refresh();
    }
    get element() {
      return this.attributeObserver.element;
    }
    get attributeName() {
      return this.attributeObserver.attributeName;
    }
    elementMatchedAttribute(element) {
      this.tokensMatched(this.readTokensForElement(element));
    }
    elementAttributeValueChanged(element) {
      const [unmatchedTokens, matchedTokens] = this.refreshTokensForElement(element);
      this.tokensUnmatched(unmatchedTokens);
      this.tokensMatched(matchedTokens);
    }
    elementUnmatchedAttribute(element) {
      this.tokensUnmatched(this.tokensByElement.getValuesForKey(element));
    }
    tokensMatched(tokens) {
      tokens.forEach((token) => this.tokenMatched(token));
    }
    tokensUnmatched(tokens) {
      tokens.forEach((token) => this.tokenUnmatched(token));
    }
    tokenMatched(token) {
      this.delegate.tokenMatched(token);
      this.tokensByElement.add(token.element, token);
    }
    tokenUnmatched(token) {
      this.delegate.tokenUnmatched(token);
      this.tokensByElement.delete(token.element, token);
    }
    refreshTokensForElement(element) {
      const previousTokens = this.tokensByElement.getValuesForKey(element);
      const currentTokens = this.readTokensForElement(element);
      const firstDifferingIndex = zip(previousTokens, currentTokens).findIndex(([previousToken, currentToken]) => !tokensAreEqual(previousToken, currentToken));
      if (firstDifferingIndex == -1) {
        return [[], []];
      } else {
        return [previousTokens.slice(firstDifferingIndex), currentTokens.slice(firstDifferingIndex)];
      }
    }
    readTokensForElement(element) {
      const attributeName = this.attributeName;
      const tokenString = element.getAttribute(attributeName) || "";
      return parseTokenString(tokenString, element, attributeName);
    }
  };
  function parseTokenString(tokenString, element, attributeName) {
    return tokenString.trim().split(/\s+/).filter((content) => content.length).map((content, index) => ({ element, attributeName, content, index }));
  }
  function zip(left, right) {
    const length = Math.max(left.length, right.length);
    return Array.from({ length }, (_, index) => [left[index], right[index]]);
  }
  function tokensAreEqual(left, right) {
    return left && right && left.index == right.index && left.content == right.content;
  }
  var ValueListObserver = class {
    constructor(element, attributeName, delegate) {
      this.tokenListObserver = new TokenListObserver(element, attributeName, this);
      this.delegate = delegate;
      this.parseResultsByToken = /* @__PURE__ */ new WeakMap();
      this.valuesByTokenByElement = /* @__PURE__ */ new WeakMap();
    }
    get started() {
      return this.tokenListObserver.started;
    }
    start() {
      this.tokenListObserver.start();
    }
    stop() {
      this.tokenListObserver.stop();
    }
    refresh() {
      this.tokenListObserver.refresh();
    }
    get element() {
      return this.tokenListObserver.element;
    }
    get attributeName() {
      return this.tokenListObserver.attributeName;
    }
    tokenMatched(token) {
      const { element } = token;
      const { value } = this.fetchParseResultForToken(token);
      if (value) {
        this.fetchValuesByTokenForElement(element).set(token, value);
        this.delegate.elementMatchedValue(element, value);
      }
    }
    tokenUnmatched(token) {
      const { element } = token;
      const { value } = this.fetchParseResultForToken(token);
      if (value) {
        this.fetchValuesByTokenForElement(element).delete(token);
        this.delegate.elementUnmatchedValue(element, value);
      }
    }
    fetchParseResultForToken(token) {
      let parseResult = this.parseResultsByToken.get(token);
      if (!parseResult) {
        parseResult = this.parseToken(token);
        this.parseResultsByToken.set(token, parseResult);
      }
      return parseResult;
    }
    fetchValuesByTokenForElement(element) {
      let valuesByToken = this.valuesByTokenByElement.get(element);
      if (!valuesByToken) {
        valuesByToken = /* @__PURE__ */ new Map();
        this.valuesByTokenByElement.set(element, valuesByToken);
      }
      return valuesByToken;
    }
    parseToken(token) {
      try {
        const value = this.delegate.parseValueForToken(token);
        return { value };
      } catch (error2) {
        return { error: error2 };
      }
    }
  };
  var BindingObserver = class {
    constructor(context, delegate) {
      this.context = context;
      this.delegate = delegate;
      this.bindingsByAction = /* @__PURE__ */ new Map();
    }
    start() {
      if (!this.valueListObserver) {
        this.valueListObserver = new ValueListObserver(this.element, this.actionAttribute, this);
        this.valueListObserver.start();
      }
    }
    stop() {
      if (this.valueListObserver) {
        this.valueListObserver.stop();
        delete this.valueListObserver;
        this.disconnectAllActions();
      }
    }
    get element() {
      return this.context.element;
    }
    get identifier() {
      return this.context.identifier;
    }
    get actionAttribute() {
      return this.schema.actionAttribute;
    }
    get schema() {
      return this.context.schema;
    }
    get bindings() {
      return Array.from(this.bindingsByAction.values());
    }
    connectAction(action) {
      const binding = new Binding(this.context, action);
      this.bindingsByAction.set(action, binding);
      this.delegate.bindingConnected(binding);
    }
    disconnectAction(action) {
      const binding = this.bindingsByAction.get(action);
      if (binding) {
        this.bindingsByAction.delete(action);
        this.delegate.bindingDisconnected(binding);
      }
    }
    disconnectAllActions() {
      this.bindings.forEach((binding) => this.delegate.bindingDisconnected(binding, true));
      this.bindingsByAction.clear();
    }
    parseValueForToken(token) {
      const action = Action.forToken(token, this.schema);
      if (action.identifier == this.identifier) {
        return action;
      }
    }
    elementMatchedValue(element, action) {
      this.connectAction(action);
    }
    elementUnmatchedValue(element, action) {
      this.disconnectAction(action);
    }
  };
  var ValueObserver = class {
    constructor(context, receiver) {
      this.context = context;
      this.receiver = receiver;
      this.stringMapObserver = new StringMapObserver(this.element, this);
      this.valueDescriptorMap = this.controller.valueDescriptorMap;
    }
    start() {
      this.stringMapObserver.start();
      this.invokeChangedCallbacksForDefaultValues();
    }
    stop() {
      this.stringMapObserver.stop();
    }
    get element() {
      return this.context.element;
    }
    get controller() {
      return this.context.controller;
    }
    getStringMapKeyForAttribute(attributeName) {
      if (attributeName in this.valueDescriptorMap) {
        return this.valueDescriptorMap[attributeName].name;
      }
    }
    stringMapKeyAdded(key, attributeName) {
      const descriptor = this.valueDescriptorMap[attributeName];
      if (!this.hasValue(key)) {
        this.invokeChangedCallback(key, descriptor.writer(this.receiver[key]), descriptor.writer(descriptor.defaultValue));
      }
    }
    stringMapValueChanged(value, name, oldValue) {
      const descriptor = this.valueDescriptorNameMap[name];
      if (value === null)
        return;
      if (oldValue === null) {
        oldValue = descriptor.writer(descriptor.defaultValue);
      }
      this.invokeChangedCallback(name, value, oldValue);
    }
    stringMapKeyRemoved(key, attributeName, oldValue) {
      const descriptor = this.valueDescriptorNameMap[key];
      if (this.hasValue(key)) {
        this.invokeChangedCallback(key, descriptor.writer(this.receiver[key]), oldValue);
      } else {
        this.invokeChangedCallback(key, descriptor.writer(descriptor.defaultValue), oldValue);
      }
    }
    invokeChangedCallbacksForDefaultValues() {
      for (const { key, name, defaultValue, writer } of this.valueDescriptors) {
        if (defaultValue != void 0 && !this.controller.data.has(key)) {
          this.invokeChangedCallback(name, writer(defaultValue), void 0);
        }
      }
    }
    invokeChangedCallback(name, rawValue, rawOldValue) {
      const changedMethodName = `${name}Changed`;
      const changedMethod = this.receiver[changedMethodName];
      if (typeof changedMethod == "function") {
        const descriptor = this.valueDescriptorNameMap[name];
        try {
          const value = descriptor.reader(rawValue);
          let oldValue = rawOldValue;
          if (rawOldValue) {
            oldValue = descriptor.reader(rawOldValue);
          }
          changedMethod.call(this.receiver, value, oldValue);
        } catch (error2) {
          if (error2 instanceof TypeError) {
            error2.message = `Stimulus Value "${this.context.identifier}.${descriptor.name}" - ${error2.message}`;
          }
          throw error2;
        }
      }
    }
    get valueDescriptors() {
      const { valueDescriptorMap } = this;
      return Object.keys(valueDescriptorMap).map((key) => valueDescriptorMap[key]);
    }
    get valueDescriptorNameMap() {
      const descriptors = {};
      Object.keys(this.valueDescriptorMap).forEach((key) => {
        const descriptor = this.valueDescriptorMap[key];
        descriptors[descriptor.name] = descriptor;
      });
      return descriptors;
    }
    hasValue(attributeName) {
      const descriptor = this.valueDescriptorNameMap[attributeName];
      const hasMethodName = `has${capitalize(descriptor.name)}`;
      return this.receiver[hasMethodName];
    }
  };
  var TargetObserver = class {
    constructor(context, delegate) {
      this.context = context;
      this.delegate = delegate;
      this.targetsByName = new Multimap();
    }
    start() {
      if (!this.tokenListObserver) {
        this.tokenListObserver = new TokenListObserver(this.element, this.attributeName, this);
        this.tokenListObserver.start();
      }
    }
    stop() {
      if (this.tokenListObserver) {
        this.disconnectAllTargets();
        this.tokenListObserver.stop();
        delete this.tokenListObserver;
      }
    }
    tokenMatched({ element, content: name }) {
      if (this.scope.containsElement(element)) {
        this.connectTarget(element, name);
      }
    }
    tokenUnmatched({ element, content: name }) {
      this.disconnectTarget(element, name);
    }
    connectTarget(element, name) {
      var _a;
      if (!this.targetsByName.has(name, element)) {
        this.targetsByName.add(name, element);
        (_a = this.tokenListObserver) === null || _a === void 0 ? void 0 : _a.pause(() => this.delegate.targetConnected(element, name));
      }
    }
    disconnectTarget(element, name) {
      var _a;
      if (this.targetsByName.has(name, element)) {
        this.targetsByName.delete(name, element);
        (_a = this.tokenListObserver) === null || _a === void 0 ? void 0 : _a.pause(() => this.delegate.targetDisconnected(element, name));
      }
    }
    disconnectAllTargets() {
      for (const name of this.targetsByName.keys) {
        for (const element of this.targetsByName.getValuesForKey(name)) {
          this.disconnectTarget(element, name);
        }
      }
    }
    get attributeName() {
      return `data-${this.context.identifier}-target`;
    }
    get element() {
      return this.context.element;
    }
    get scope() {
      return this.context.scope;
    }
  };
  function readInheritableStaticArrayValues(constructor, propertyName) {
    const ancestors = getAncestorsForConstructor(constructor);
    return Array.from(ancestors.reduce((values, constructor2) => {
      getOwnStaticArrayValues(constructor2, propertyName).forEach((name) => values.add(name));
      return values;
    }, /* @__PURE__ */ new Set()));
  }
  function readInheritableStaticObjectPairs(constructor, propertyName) {
    const ancestors = getAncestorsForConstructor(constructor);
    return ancestors.reduce((pairs, constructor2) => {
      pairs.push(...getOwnStaticObjectPairs(constructor2, propertyName));
      return pairs;
    }, []);
  }
  function getAncestorsForConstructor(constructor) {
    const ancestors = [];
    while (constructor) {
      ancestors.push(constructor);
      constructor = Object.getPrototypeOf(constructor);
    }
    return ancestors.reverse();
  }
  function getOwnStaticArrayValues(constructor, propertyName) {
    const definition = constructor[propertyName];
    return Array.isArray(definition) ? definition : [];
  }
  function getOwnStaticObjectPairs(constructor, propertyName) {
    const definition = constructor[propertyName];
    return definition ? Object.keys(definition).map((key) => [key, definition[key]]) : [];
  }
  var OutletObserver = class {
    constructor(context, delegate) {
      this.started = false;
      this.context = context;
      this.delegate = delegate;
      this.outletsByName = new Multimap();
      this.outletElementsByName = new Multimap();
      this.selectorObserverMap = /* @__PURE__ */ new Map();
      this.attributeObserverMap = /* @__PURE__ */ new Map();
    }
    start() {
      if (!this.started) {
        this.outletDefinitions.forEach((outletName) => {
          this.setupSelectorObserverForOutlet(outletName);
          this.setupAttributeObserverForOutlet(outletName);
        });
        this.started = true;
        this.dependentContexts.forEach((context) => context.refresh());
      }
    }
    refresh() {
      this.selectorObserverMap.forEach((observer) => observer.refresh());
      this.attributeObserverMap.forEach((observer) => observer.refresh());
    }
    stop() {
      if (this.started) {
        this.started = false;
        this.disconnectAllOutlets();
        this.stopSelectorObservers();
        this.stopAttributeObservers();
      }
    }
    stopSelectorObservers() {
      if (this.selectorObserverMap.size > 0) {
        this.selectorObserverMap.forEach((observer) => observer.stop());
        this.selectorObserverMap.clear();
      }
    }
    stopAttributeObservers() {
      if (this.attributeObserverMap.size > 0) {
        this.attributeObserverMap.forEach((observer) => observer.stop());
        this.attributeObserverMap.clear();
      }
    }
    selectorMatched(element, _selector, { outletName }) {
      const outlet = this.getOutlet(element, outletName);
      if (outlet) {
        this.connectOutlet(outlet, element, outletName);
      }
    }
    selectorUnmatched(element, _selector, { outletName }) {
      const outlet = this.getOutletFromMap(element, outletName);
      if (outlet) {
        this.disconnectOutlet(outlet, element, outletName);
      }
    }
    selectorMatchElement(element, { outletName }) {
      const selector = this.selector(outletName);
      const hasOutlet = this.hasOutlet(element, outletName);
      const hasOutletController = element.matches(`[${this.schema.controllerAttribute}~=${outletName}]`);
      if (selector) {
        return hasOutlet && hasOutletController && element.matches(selector);
      } else {
        return false;
      }
    }
    elementMatchedAttribute(_element, attributeName) {
      const outletName = this.getOutletNameFromOutletAttributeName(attributeName);
      if (outletName) {
        this.updateSelectorObserverForOutlet(outletName);
      }
    }
    elementAttributeValueChanged(_element, attributeName) {
      const outletName = this.getOutletNameFromOutletAttributeName(attributeName);
      if (outletName) {
        this.updateSelectorObserverForOutlet(outletName);
      }
    }
    elementUnmatchedAttribute(_element, attributeName) {
      const outletName = this.getOutletNameFromOutletAttributeName(attributeName);
      if (outletName) {
        this.updateSelectorObserverForOutlet(outletName);
      }
    }
    connectOutlet(outlet, element, outletName) {
      var _a;
      if (!this.outletElementsByName.has(outletName, element)) {
        this.outletsByName.add(outletName, outlet);
        this.outletElementsByName.add(outletName, element);
        (_a = this.selectorObserverMap.get(outletName)) === null || _a === void 0 ? void 0 : _a.pause(() => this.delegate.outletConnected(outlet, element, outletName));
      }
    }
    disconnectOutlet(outlet, element, outletName) {
      var _a;
      if (this.outletElementsByName.has(outletName, element)) {
        this.outletsByName.delete(outletName, outlet);
        this.outletElementsByName.delete(outletName, element);
        (_a = this.selectorObserverMap.get(outletName)) === null || _a === void 0 ? void 0 : _a.pause(() => this.delegate.outletDisconnected(outlet, element, outletName));
      }
    }
    disconnectAllOutlets() {
      for (const outletName of this.outletElementsByName.keys) {
        for (const element of this.outletElementsByName.getValuesForKey(outletName)) {
          for (const outlet of this.outletsByName.getValuesForKey(outletName)) {
            this.disconnectOutlet(outlet, element, outletName);
          }
        }
      }
    }
    updateSelectorObserverForOutlet(outletName) {
      const observer = this.selectorObserverMap.get(outletName);
      if (observer) {
        observer.selector = this.selector(outletName);
      }
    }
    setupSelectorObserverForOutlet(outletName) {
      const selector = this.selector(outletName);
      const selectorObserver = new SelectorObserver(document.body, selector, this, { outletName });
      this.selectorObserverMap.set(outletName, selectorObserver);
      selectorObserver.start();
    }
    setupAttributeObserverForOutlet(outletName) {
      const attributeName = this.attributeNameForOutletName(outletName);
      const attributeObserver = new AttributeObserver(this.scope.element, attributeName, this);
      this.attributeObserverMap.set(outletName, attributeObserver);
      attributeObserver.start();
    }
    selector(outletName) {
      return this.scope.outlets.getSelectorForOutletName(outletName);
    }
    attributeNameForOutletName(outletName) {
      return this.scope.schema.outletAttributeForScope(this.identifier, outletName);
    }
    getOutletNameFromOutletAttributeName(attributeName) {
      return this.outletDefinitions.find((outletName) => this.attributeNameForOutletName(outletName) === attributeName);
    }
    get outletDependencies() {
      const dependencies = new Multimap();
      this.router.modules.forEach((module) => {
        const constructor = module.definition.controllerConstructor;
        const outlets = readInheritableStaticArrayValues(constructor, "outlets");
        outlets.forEach((outlet) => dependencies.add(outlet, module.identifier));
      });
      return dependencies;
    }
    get outletDefinitions() {
      return this.outletDependencies.getKeysForValue(this.identifier);
    }
    get dependentControllerIdentifiers() {
      return this.outletDependencies.getValuesForKey(this.identifier);
    }
    get dependentContexts() {
      const identifiers = this.dependentControllerIdentifiers;
      return this.router.contexts.filter((context) => identifiers.includes(context.identifier));
    }
    hasOutlet(element, outletName) {
      return !!this.getOutlet(element, outletName) || !!this.getOutletFromMap(element, outletName);
    }
    getOutlet(element, outletName) {
      return this.application.getControllerForElementAndIdentifier(element, outletName);
    }
    getOutletFromMap(element, outletName) {
      return this.outletsByName.getValuesForKey(outletName).find((outlet) => outlet.element === element);
    }
    get scope() {
      return this.context.scope;
    }
    get schema() {
      return this.context.schema;
    }
    get identifier() {
      return this.context.identifier;
    }
    get application() {
      return this.context.application;
    }
    get router() {
      return this.application.router;
    }
  };
  var Context = class {
    constructor(module, scope) {
      this.logDebugActivity = (functionName, detail = {}) => {
        const { identifier, controller, element } = this;
        detail = Object.assign({ identifier, controller, element }, detail);
        this.application.logDebugActivity(this.identifier, functionName, detail);
      };
      this.module = module;
      this.scope = scope;
      this.controller = new module.controllerConstructor(this);
      this.bindingObserver = new BindingObserver(this, this.dispatcher);
      this.valueObserver = new ValueObserver(this, this.controller);
      this.targetObserver = new TargetObserver(this, this);
      this.outletObserver = new OutletObserver(this, this);
      try {
        this.controller.initialize();
        this.logDebugActivity("initialize");
      } catch (error2) {
        this.handleError(error2, "initializing controller");
      }
    }
    connect() {
      this.bindingObserver.start();
      this.valueObserver.start();
      this.targetObserver.start();
      this.outletObserver.start();
      try {
        this.controller.connect();
        this.logDebugActivity("connect");
      } catch (error2) {
        this.handleError(error2, "connecting controller");
      }
    }
    refresh() {
      this.outletObserver.refresh();
    }
    disconnect() {
      try {
        this.controller.disconnect();
        this.logDebugActivity("disconnect");
      } catch (error2) {
        this.handleError(error2, "disconnecting controller");
      }
      this.outletObserver.stop();
      this.targetObserver.stop();
      this.valueObserver.stop();
      this.bindingObserver.stop();
    }
    get application() {
      return this.module.application;
    }
    get identifier() {
      return this.module.identifier;
    }
    get schema() {
      return this.application.schema;
    }
    get dispatcher() {
      return this.application.dispatcher;
    }
    get element() {
      return this.scope.element;
    }
    get parentElement() {
      return this.element.parentElement;
    }
    handleError(error2, message, detail = {}) {
      const { identifier, controller, element } = this;
      detail = Object.assign({ identifier, controller, element }, detail);
      this.application.handleError(error2, `Error ${message}`, detail);
    }
    targetConnected(element, name) {
      this.invokeControllerMethod(`${name}TargetConnected`, element);
    }
    targetDisconnected(element, name) {
      this.invokeControllerMethod(`${name}TargetDisconnected`, element);
    }
    outletConnected(outlet, element, name) {
      this.invokeControllerMethod(`${namespaceCamelize(name)}OutletConnected`, outlet, element);
    }
    outletDisconnected(outlet, element, name) {
      this.invokeControllerMethod(`${namespaceCamelize(name)}OutletDisconnected`, outlet, element);
    }
    invokeControllerMethod(methodName, ...args) {
      const controller = this.controller;
      if (typeof controller[methodName] == "function") {
        controller[methodName](...args);
      }
    }
  };
  function bless(constructor) {
    return shadow(constructor, getBlessedProperties(constructor));
  }
  function shadow(constructor, properties) {
    const shadowConstructor = extend(constructor);
    const shadowProperties = getShadowProperties(constructor.prototype, properties);
    Object.defineProperties(shadowConstructor.prototype, shadowProperties);
    return shadowConstructor;
  }
  function getBlessedProperties(constructor) {
    const blessings = readInheritableStaticArrayValues(constructor, "blessings");
    return blessings.reduce((blessedProperties, blessing) => {
      const properties = blessing(constructor);
      for (const key in properties) {
        const descriptor = blessedProperties[key] || {};
        blessedProperties[key] = Object.assign(descriptor, properties[key]);
      }
      return blessedProperties;
    }, {});
  }
  function getShadowProperties(prototype, properties) {
    return getOwnKeys(properties).reduce((shadowProperties, key) => {
      const descriptor = getShadowedDescriptor(prototype, properties, key);
      if (descriptor) {
        Object.assign(shadowProperties, { [key]: descriptor });
      }
      return shadowProperties;
    }, {});
  }
  function getShadowedDescriptor(prototype, properties, key) {
    const shadowingDescriptor = Object.getOwnPropertyDescriptor(prototype, key);
    const shadowedByValue = shadowingDescriptor && "value" in shadowingDescriptor;
    if (!shadowedByValue) {
      const descriptor = Object.getOwnPropertyDescriptor(properties, key).value;
      if (shadowingDescriptor) {
        descriptor.get = shadowingDescriptor.get || descriptor.get;
        descriptor.set = shadowingDescriptor.set || descriptor.set;
      }
      return descriptor;
    }
  }
  var getOwnKeys = (() => {
    if (typeof Object.getOwnPropertySymbols == "function") {
      return (object) => [...Object.getOwnPropertyNames(object), ...Object.getOwnPropertySymbols(object)];
    } else {
      return Object.getOwnPropertyNames;
    }
  })();
  var extend = (() => {
    function extendWithReflect(constructor) {
      function extended() {
        return Reflect.construct(constructor, arguments, new.target);
      }
      extended.prototype = Object.create(constructor.prototype, {
        constructor: { value: extended }
      });
      Reflect.setPrototypeOf(extended, constructor);
      return extended;
    }
    function testReflectExtension() {
      const a = function() {
        this.a.call(this);
      };
      const b = extendWithReflect(a);
      b.prototype.a = function() {
      };
      return new b();
    }
    try {
      testReflectExtension();
      return extendWithReflect;
    } catch (error2) {
      return (constructor) => class extended extends constructor {
      };
    }
  })();
  function blessDefinition(definition) {
    return {
      identifier: definition.identifier,
      controllerConstructor: bless(definition.controllerConstructor)
    };
  }
  var Module = class {
    constructor(application2, definition) {
      this.application = application2;
      this.definition = blessDefinition(definition);
      this.contextsByScope = /* @__PURE__ */ new WeakMap();
      this.connectedContexts = /* @__PURE__ */ new Set();
    }
    get identifier() {
      return this.definition.identifier;
    }
    get controllerConstructor() {
      return this.definition.controllerConstructor;
    }
    get contexts() {
      return Array.from(this.connectedContexts);
    }
    connectContextForScope(scope) {
      const context = this.fetchContextForScope(scope);
      this.connectedContexts.add(context);
      context.connect();
    }
    disconnectContextForScope(scope) {
      const context = this.contextsByScope.get(scope);
      if (context) {
        this.connectedContexts.delete(context);
        context.disconnect();
      }
    }
    fetchContextForScope(scope) {
      let context = this.contextsByScope.get(scope);
      if (!context) {
        context = new Context(this, scope);
        this.contextsByScope.set(scope, context);
      }
      return context;
    }
  };
  var ClassMap = class {
    constructor(scope) {
      this.scope = scope;
    }
    has(name) {
      return this.data.has(this.getDataKey(name));
    }
    get(name) {
      return this.getAll(name)[0];
    }
    getAll(name) {
      const tokenString = this.data.get(this.getDataKey(name)) || "";
      return tokenize(tokenString);
    }
    getAttributeName(name) {
      return this.data.getAttributeNameForKey(this.getDataKey(name));
    }
    getDataKey(name) {
      return `${name}-class`;
    }
    get data() {
      return this.scope.data;
    }
  };
  var DataMap = class {
    constructor(scope) {
      this.scope = scope;
    }
    get element() {
      return this.scope.element;
    }
    get identifier() {
      return this.scope.identifier;
    }
    get(key) {
      const name = this.getAttributeNameForKey(key);
      return this.element.getAttribute(name);
    }
    set(key, value) {
      const name = this.getAttributeNameForKey(key);
      this.element.setAttribute(name, value);
      return this.get(key);
    }
    has(key) {
      const name = this.getAttributeNameForKey(key);
      return this.element.hasAttribute(name);
    }
    delete(key) {
      if (this.has(key)) {
        const name = this.getAttributeNameForKey(key);
        this.element.removeAttribute(name);
        return true;
      } else {
        return false;
      }
    }
    getAttributeNameForKey(key) {
      return `data-${this.identifier}-${dasherize(key)}`;
    }
  };
  var Guide = class {
    constructor(logger) {
      this.warnedKeysByObject = /* @__PURE__ */ new WeakMap();
      this.logger = logger;
    }
    warn(object, key, message) {
      let warnedKeys = this.warnedKeysByObject.get(object);
      if (!warnedKeys) {
        warnedKeys = /* @__PURE__ */ new Set();
        this.warnedKeysByObject.set(object, warnedKeys);
      }
      if (!warnedKeys.has(key)) {
        warnedKeys.add(key);
        this.logger.warn(message, object);
      }
    }
  };
  function attributeValueContainsToken(attributeName, token) {
    return `[${attributeName}~="${token}"]`;
  }
  var TargetSet = class {
    constructor(scope) {
      this.scope = scope;
    }
    get element() {
      return this.scope.element;
    }
    get identifier() {
      return this.scope.identifier;
    }
    get schema() {
      return this.scope.schema;
    }
    has(targetName) {
      return this.find(targetName) != null;
    }
    find(...targetNames) {
      return targetNames.reduce((target, targetName) => target || this.findTarget(targetName) || this.findLegacyTarget(targetName), void 0);
    }
    findAll(...targetNames) {
      return targetNames.reduce((targets, targetName) => [
        ...targets,
        ...this.findAllTargets(targetName),
        ...this.findAllLegacyTargets(targetName)
      ], []);
    }
    findTarget(targetName) {
      const selector = this.getSelectorForTargetName(targetName);
      return this.scope.findElement(selector);
    }
    findAllTargets(targetName) {
      const selector = this.getSelectorForTargetName(targetName);
      return this.scope.findAllElements(selector);
    }
    getSelectorForTargetName(targetName) {
      const attributeName = this.schema.targetAttributeForScope(this.identifier);
      return attributeValueContainsToken(attributeName, targetName);
    }
    findLegacyTarget(targetName) {
      const selector = this.getLegacySelectorForTargetName(targetName);
      return this.deprecate(this.scope.findElement(selector), targetName);
    }
    findAllLegacyTargets(targetName) {
      const selector = this.getLegacySelectorForTargetName(targetName);
      return this.scope.findAllElements(selector).map((element) => this.deprecate(element, targetName));
    }
    getLegacySelectorForTargetName(targetName) {
      const targetDescriptor = `${this.identifier}.${targetName}`;
      return attributeValueContainsToken(this.schema.targetAttribute, targetDescriptor);
    }
    deprecate(element, targetName) {
      if (element) {
        const { identifier } = this;
        const attributeName = this.schema.targetAttribute;
        const revisedAttributeName = this.schema.targetAttributeForScope(identifier);
        this.guide.warn(element, `target:${targetName}`, `Please replace ${attributeName}="${identifier}.${targetName}" with ${revisedAttributeName}="${targetName}". The ${attributeName} attribute is deprecated and will be removed in a future version of Stimulus.`);
      }
      return element;
    }
    get guide() {
      return this.scope.guide;
    }
  };
  var OutletSet = class {
    constructor(scope, controllerElement) {
      this.scope = scope;
      this.controllerElement = controllerElement;
    }
    get element() {
      return this.scope.element;
    }
    get identifier() {
      return this.scope.identifier;
    }
    get schema() {
      return this.scope.schema;
    }
    has(outletName) {
      return this.find(outletName) != null;
    }
    find(...outletNames) {
      return outletNames.reduce((outlet, outletName) => outlet || this.findOutlet(outletName), void 0);
    }
    findAll(...outletNames) {
      return outletNames.reduce((outlets, outletName) => [...outlets, ...this.findAllOutlets(outletName)], []);
    }
    getSelectorForOutletName(outletName) {
      const attributeName = this.schema.outletAttributeForScope(this.identifier, outletName);
      return this.controllerElement.getAttribute(attributeName);
    }
    findOutlet(outletName) {
      const selector = this.getSelectorForOutletName(outletName);
      if (selector)
        return this.findElement(selector, outletName);
    }
    findAllOutlets(outletName) {
      const selector = this.getSelectorForOutletName(outletName);
      return selector ? this.findAllElements(selector, outletName) : [];
    }
    findElement(selector, outletName) {
      const elements = this.scope.queryElements(selector);
      return elements.filter((element) => this.matchesElement(element, selector, outletName))[0];
    }
    findAllElements(selector, outletName) {
      const elements = this.scope.queryElements(selector);
      return elements.filter((element) => this.matchesElement(element, selector, outletName));
    }
    matchesElement(element, selector, outletName) {
      const controllerAttribute = element.getAttribute(this.scope.schema.controllerAttribute) || "";
      return element.matches(selector) && controllerAttribute.split(" ").includes(outletName);
    }
  };
  var Scope = class _Scope {
    constructor(schema, element, identifier, logger) {
      this.targets = new TargetSet(this);
      this.classes = new ClassMap(this);
      this.data = new DataMap(this);
      this.containsElement = (element2) => {
        return element2.closest(this.controllerSelector) === this.element;
      };
      this.schema = schema;
      this.element = element;
      this.identifier = identifier;
      this.guide = new Guide(logger);
      this.outlets = new OutletSet(this.documentScope, element);
    }
    findElement(selector) {
      return this.element.matches(selector) ? this.element : this.queryElements(selector).find(this.containsElement);
    }
    findAllElements(selector) {
      return [
        ...this.element.matches(selector) ? [this.element] : [],
        ...this.queryElements(selector).filter(this.containsElement)
      ];
    }
    queryElements(selector) {
      return Array.from(this.element.querySelectorAll(selector));
    }
    get controllerSelector() {
      return attributeValueContainsToken(this.schema.controllerAttribute, this.identifier);
    }
    get isDocumentScope() {
      return this.element === document.documentElement;
    }
    get documentScope() {
      return this.isDocumentScope ? this : new _Scope(this.schema, document.documentElement, this.identifier, this.guide.logger);
    }
  };
  var ScopeObserver = class {
    constructor(element, schema, delegate) {
      this.element = element;
      this.schema = schema;
      this.delegate = delegate;
      this.valueListObserver = new ValueListObserver(this.element, this.controllerAttribute, this);
      this.scopesByIdentifierByElement = /* @__PURE__ */ new WeakMap();
      this.scopeReferenceCounts = /* @__PURE__ */ new WeakMap();
    }
    start() {
      this.valueListObserver.start();
    }
    stop() {
      this.valueListObserver.stop();
    }
    get controllerAttribute() {
      return this.schema.controllerAttribute;
    }
    parseValueForToken(token) {
      const { element, content: identifier } = token;
      return this.parseValueForElementAndIdentifier(element, identifier);
    }
    parseValueForElementAndIdentifier(element, identifier) {
      const scopesByIdentifier = this.fetchScopesByIdentifierForElement(element);
      let scope = scopesByIdentifier.get(identifier);
      if (!scope) {
        scope = this.delegate.createScopeForElementAndIdentifier(element, identifier);
        scopesByIdentifier.set(identifier, scope);
      }
      return scope;
    }
    elementMatchedValue(element, value) {
      const referenceCount = (this.scopeReferenceCounts.get(value) || 0) + 1;
      this.scopeReferenceCounts.set(value, referenceCount);
      if (referenceCount == 1) {
        this.delegate.scopeConnected(value);
      }
    }
    elementUnmatchedValue(element, value) {
      const referenceCount = this.scopeReferenceCounts.get(value);
      if (referenceCount) {
        this.scopeReferenceCounts.set(value, referenceCount - 1);
        if (referenceCount == 1) {
          this.delegate.scopeDisconnected(value);
        }
      }
    }
    fetchScopesByIdentifierForElement(element) {
      let scopesByIdentifier = this.scopesByIdentifierByElement.get(element);
      if (!scopesByIdentifier) {
        scopesByIdentifier = /* @__PURE__ */ new Map();
        this.scopesByIdentifierByElement.set(element, scopesByIdentifier);
      }
      return scopesByIdentifier;
    }
  };
  var Router = class {
    constructor(application2) {
      this.application = application2;
      this.scopeObserver = new ScopeObserver(this.element, this.schema, this);
      this.scopesByIdentifier = new Multimap();
      this.modulesByIdentifier = /* @__PURE__ */ new Map();
    }
    get element() {
      return this.application.element;
    }
    get schema() {
      return this.application.schema;
    }
    get logger() {
      return this.application.logger;
    }
    get controllerAttribute() {
      return this.schema.controllerAttribute;
    }
    get modules() {
      return Array.from(this.modulesByIdentifier.values());
    }
    get contexts() {
      return this.modules.reduce((contexts, module) => contexts.concat(module.contexts), []);
    }
    start() {
      this.scopeObserver.start();
    }
    stop() {
      this.scopeObserver.stop();
    }
    loadDefinition(definition) {
      this.unloadIdentifier(definition.identifier);
      const module = new Module(this.application, definition);
      this.connectModule(module);
      const afterLoad = definition.controllerConstructor.afterLoad;
      if (afterLoad) {
        afterLoad.call(definition.controllerConstructor, definition.identifier, this.application);
      }
    }
    unloadIdentifier(identifier) {
      const module = this.modulesByIdentifier.get(identifier);
      if (module) {
        this.disconnectModule(module);
      }
    }
    getContextForElementAndIdentifier(element, identifier) {
      const module = this.modulesByIdentifier.get(identifier);
      if (module) {
        return module.contexts.find((context) => context.element == element);
      }
    }
    proposeToConnectScopeForElementAndIdentifier(element, identifier) {
      const scope = this.scopeObserver.parseValueForElementAndIdentifier(element, identifier);
      if (scope) {
        this.scopeObserver.elementMatchedValue(scope.element, scope);
      } else {
        console.error(`Couldn't find or create scope for identifier: "${identifier}" and element:`, element);
      }
    }
    handleError(error2, message, detail) {
      this.application.handleError(error2, message, detail);
    }
    createScopeForElementAndIdentifier(element, identifier) {
      return new Scope(this.schema, element, identifier, this.logger);
    }
    scopeConnected(scope) {
      this.scopesByIdentifier.add(scope.identifier, scope);
      const module = this.modulesByIdentifier.get(scope.identifier);
      if (module) {
        module.connectContextForScope(scope);
      }
    }
    scopeDisconnected(scope) {
      this.scopesByIdentifier.delete(scope.identifier, scope);
      const module = this.modulesByIdentifier.get(scope.identifier);
      if (module) {
        module.disconnectContextForScope(scope);
      }
    }
    connectModule(module) {
      this.modulesByIdentifier.set(module.identifier, module);
      const scopes = this.scopesByIdentifier.getValuesForKey(module.identifier);
      scopes.forEach((scope) => module.connectContextForScope(scope));
    }
    disconnectModule(module) {
      this.modulesByIdentifier.delete(module.identifier);
      const scopes = this.scopesByIdentifier.getValuesForKey(module.identifier);
      scopes.forEach((scope) => module.disconnectContextForScope(scope));
    }
  };
  var defaultSchema = {
    controllerAttribute: "data-controller",
    actionAttribute: "data-action",
    targetAttribute: "data-target",
    targetAttributeForScope: (identifier) => `data-${identifier}-target`,
    outletAttributeForScope: (identifier, outlet) => `data-${identifier}-${outlet}-outlet`,
    keyMappings: Object.assign(Object.assign({ enter: "Enter", tab: "Tab", esc: "Escape", space: " ", up: "ArrowUp", down: "ArrowDown", left: "ArrowLeft", right: "ArrowRight", home: "Home", end: "End", page_up: "PageUp", page_down: "PageDown" }, objectFromEntries("abcdefghijklmnopqrstuvwxyz".split("").map((c) => [c, c]))), objectFromEntries("0123456789".split("").map((n) => [n, n])))
  };
  function objectFromEntries(array) {
    return array.reduce((memo, [k, v]) => Object.assign(Object.assign({}, memo), { [k]: v }), {});
  }
  var Application = class {
    constructor(element = document.documentElement, schema = defaultSchema) {
      this.logger = console;
      this.debug = false;
      this.logDebugActivity = (identifier, functionName, detail = {}) => {
        if (this.debug) {
          this.logFormattedMessage(identifier, functionName, detail);
        }
      };
      this.element = element;
      this.schema = schema;
      this.dispatcher = new Dispatcher(this);
      this.router = new Router(this);
      this.actionDescriptorFilters = Object.assign({}, defaultActionDescriptorFilters);
    }
    static start(element, schema) {
      const application2 = new this(element, schema);
      application2.start();
      return application2;
    }
    async start() {
      await domReady();
      this.logDebugActivity("application", "starting");
      this.dispatcher.start();
      this.router.start();
      this.logDebugActivity("application", "start");
    }
    stop() {
      this.logDebugActivity("application", "stopping");
      this.dispatcher.stop();
      this.router.stop();
      this.logDebugActivity("application", "stop");
    }
    register(identifier, controllerConstructor) {
      this.load({ identifier, controllerConstructor });
    }
    registerActionOption(name, filter) {
      this.actionDescriptorFilters[name] = filter;
    }
    load(head, ...rest) {
      const definitions = Array.isArray(head) ? head : [head, ...rest];
      definitions.forEach((definition) => {
        if (definition.controllerConstructor.shouldLoad) {
          this.router.loadDefinition(definition);
        }
      });
    }
    unload(head, ...rest) {
      const identifiers = Array.isArray(head) ? head : [head, ...rest];
      identifiers.forEach((identifier) => this.router.unloadIdentifier(identifier));
    }
    get controllers() {
      return this.router.contexts.map((context) => context.controller);
    }
    getControllerForElementAndIdentifier(element, identifier) {
      const context = this.router.getContextForElementAndIdentifier(element, identifier);
      return context ? context.controller : null;
    }
    handleError(error2, message, detail) {
      var _a;
      this.logger.error(`%s

%o

%o`, message, error2, detail);
      (_a = window.onerror) === null || _a === void 0 ? void 0 : _a.call(window, message, "", 0, 0, error2);
    }
    logFormattedMessage(identifier, functionName, detail = {}) {
      detail = Object.assign({ application: this }, detail);
      this.logger.groupCollapsed(`${identifier} #${functionName}`);
      this.logger.log("details:", Object.assign({}, detail));
      this.logger.groupEnd();
    }
  };
  function domReady() {
    return new Promise((resolve) => {
      if (document.readyState == "loading") {
        document.addEventListener("DOMContentLoaded", () => resolve());
      } else {
        resolve();
      }
    });
  }
  function ClassPropertiesBlessing(constructor) {
    const classes = readInheritableStaticArrayValues(constructor, "classes");
    return classes.reduce((properties, classDefinition) => {
      return Object.assign(properties, propertiesForClassDefinition(classDefinition));
    }, {});
  }
  function propertiesForClassDefinition(key) {
    return {
      [`${key}Class`]: {
        get() {
          const { classes } = this;
          if (classes.has(key)) {
            return classes.get(key);
          } else {
            const attribute = classes.getAttributeName(key);
            throw new Error(`Missing attribute "${attribute}"`);
          }
        }
      },
      [`${key}Classes`]: {
        get() {
          return this.classes.getAll(key);
        }
      },
      [`has${capitalize(key)}Class`]: {
        get() {
          return this.classes.has(key);
        }
      }
    };
  }
  function OutletPropertiesBlessing(constructor) {
    const outlets = readInheritableStaticArrayValues(constructor, "outlets");
    return outlets.reduce((properties, outletDefinition) => {
      return Object.assign(properties, propertiesForOutletDefinition(outletDefinition));
    }, {});
  }
  function getOutletController(controller, element, identifier) {
    return controller.application.getControllerForElementAndIdentifier(element, identifier);
  }
  function getControllerAndEnsureConnectedScope(controller, element, outletName) {
    let outletController = getOutletController(controller, element, outletName);
    if (outletController)
      return outletController;
    controller.application.router.proposeToConnectScopeForElementAndIdentifier(element, outletName);
    outletController = getOutletController(controller, element, outletName);
    if (outletController)
      return outletController;
  }
  function propertiesForOutletDefinition(name) {
    const camelizedName = namespaceCamelize(name);
    return {
      [`${camelizedName}Outlet`]: {
        get() {
          const outletElement = this.outlets.find(name);
          const selector = this.outlets.getSelectorForOutletName(name);
          if (outletElement) {
            const outletController = getControllerAndEnsureConnectedScope(this, outletElement, name);
            if (outletController)
              return outletController;
            throw new Error(`The provided outlet element is missing an outlet controller "${name}" instance for host controller "${this.identifier}"`);
          }
          throw new Error(`Missing outlet element "${name}" for host controller "${this.identifier}". Stimulus couldn't find a matching outlet element using selector "${selector}".`);
        }
      },
      [`${camelizedName}Outlets`]: {
        get() {
          const outlets = this.outlets.findAll(name);
          if (outlets.length > 0) {
            return outlets.map((outletElement) => {
              const outletController = getControllerAndEnsureConnectedScope(this, outletElement, name);
              if (outletController)
                return outletController;
              console.warn(`The provided outlet element is missing an outlet controller "${name}" instance for host controller "${this.identifier}"`, outletElement);
            }).filter((controller) => controller);
          }
          return [];
        }
      },
      [`${camelizedName}OutletElement`]: {
        get() {
          const outletElement = this.outlets.find(name);
          const selector = this.outlets.getSelectorForOutletName(name);
          if (outletElement) {
            return outletElement;
          } else {
            throw new Error(`Missing outlet element "${name}" for host controller "${this.identifier}". Stimulus couldn't find a matching outlet element using selector "${selector}".`);
          }
        }
      },
      [`${camelizedName}OutletElements`]: {
        get() {
          return this.outlets.findAll(name);
        }
      },
      [`has${capitalize(camelizedName)}Outlet`]: {
        get() {
          return this.outlets.has(name);
        }
      }
    };
  }
  function TargetPropertiesBlessing(constructor) {
    const targets = readInheritableStaticArrayValues(constructor, "targets");
    return targets.reduce((properties, targetDefinition) => {
      return Object.assign(properties, propertiesForTargetDefinition(targetDefinition));
    }, {});
  }
  function propertiesForTargetDefinition(name) {
    return {
      [`${name}Target`]: {
        get() {
          const target = this.targets.find(name);
          if (target) {
            return target;
          } else {
            throw new Error(`Missing target element "${name}" for "${this.identifier}" controller`);
          }
        }
      },
      [`${name}Targets`]: {
        get() {
          return this.targets.findAll(name);
        }
      },
      [`has${capitalize(name)}Target`]: {
        get() {
          return this.targets.has(name);
        }
      }
    };
  }
  function ValuePropertiesBlessing(constructor) {
    const valueDefinitionPairs = readInheritableStaticObjectPairs(constructor, "values");
    const propertyDescriptorMap = {
      valueDescriptorMap: {
        get() {
          return valueDefinitionPairs.reduce((result, valueDefinitionPair) => {
            const valueDescriptor = parseValueDefinitionPair(valueDefinitionPair, this.identifier);
            const attributeName = this.data.getAttributeNameForKey(valueDescriptor.key);
            return Object.assign(result, { [attributeName]: valueDescriptor });
          }, {});
        }
      }
    };
    return valueDefinitionPairs.reduce((properties, valueDefinitionPair) => {
      return Object.assign(properties, propertiesForValueDefinitionPair(valueDefinitionPair));
    }, propertyDescriptorMap);
  }
  function propertiesForValueDefinitionPair(valueDefinitionPair, controller) {
    const definition = parseValueDefinitionPair(valueDefinitionPair, controller);
    const { key, name, reader: read, writer: write } = definition;
    return {
      [name]: {
        get() {
          const value = this.data.get(key);
          if (value !== null) {
            return read(value);
          } else {
            return definition.defaultValue;
          }
        },
        set(value) {
          if (value === void 0) {
            this.data.delete(key);
          } else {
            this.data.set(key, write(value));
          }
        }
      },
      [`has${capitalize(name)}`]: {
        get() {
          return this.data.has(key) || definition.hasCustomDefaultValue;
        }
      }
    };
  }
  function parseValueDefinitionPair([token, typeDefinition], controller) {
    return valueDescriptorForTokenAndTypeDefinition({
      controller,
      token,
      typeDefinition
    });
  }
  function parseValueTypeConstant(constant) {
    switch (constant) {
      case Array:
        return "array";
      case Boolean:
        return "boolean";
      case Number:
        return "number";
      case Object:
        return "object";
      case String:
        return "string";
    }
  }
  function parseValueTypeDefault(defaultValue) {
    switch (typeof defaultValue) {
      case "boolean":
        return "boolean";
      case "number":
        return "number";
      case "string":
        return "string";
    }
    if (Array.isArray(defaultValue))
      return "array";
    if (Object.prototype.toString.call(defaultValue) === "[object Object]")
      return "object";
  }
  function parseValueTypeObject(payload) {
    const { controller, token, typeObject } = payload;
    const hasType = isSomething(typeObject.type);
    const hasDefault = isSomething(typeObject.default);
    const fullObject = hasType && hasDefault;
    const onlyType = hasType && !hasDefault;
    const onlyDefault = !hasType && hasDefault;
    const typeFromObject = parseValueTypeConstant(typeObject.type);
    const typeFromDefaultValue = parseValueTypeDefault(payload.typeObject.default);
    if (onlyType)
      return typeFromObject;
    if (onlyDefault)
      return typeFromDefaultValue;
    if (typeFromObject !== typeFromDefaultValue) {
      const propertyPath = controller ? `${controller}.${token}` : token;
      throw new Error(`The specified default value for the Stimulus Value "${propertyPath}" must match the defined type "${typeFromObject}". The provided default value of "${typeObject.default}" is of type "${typeFromDefaultValue}".`);
    }
    if (fullObject)
      return typeFromObject;
  }
  function parseValueTypeDefinition(payload) {
    const { controller, token, typeDefinition } = payload;
    const typeObject = { controller, token, typeObject: typeDefinition };
    const typeFromObject = parseValueTypeObject(typeObject);
    const typeFromDefaultValue = parseValueTypeDefault(typeDefinition);
    const typeFromConstant = parseValueTypeConstant(typeDefinition);
    const type = typeFromObject || typeFromDefaultValue || typeFromConstant;
    if (type)
      return type;
    const propertyPath = controller ? `${controller}.${typeDefinition}` : token;
    throw new Error(`Unknown value type "${propertyPath}" for "${token}" value`);
  }
  function defaultValueForDefinition(typeDefinition) {
    const constant = parseValueTypeConstant(typeDefinition);
    if (constant)
      return defaultValuesByType[constant];
    const hasDefault = hasProperty(typeDefinition, "default");
    const hasType = hasProperty(typeDefinition, "type");
    const typeObject = typeDefinition;
    if (hasDefault)
      return typeObject.default;
    if (hasType) {
      const { type } = typeObject;
      const constantFromType = parseValueTypeConstant(type);
      if (constantFromType)
        return defaultValuesByType[constantFromType];
    }
    return typeDefinition;
  }
  function valueDescriptorForTokenAndTypeDefinition(payload) {
    const { token, typeDefinition } = payload;
    const key = `${dasherize(token)}-value`;
    const type = parseValueTypeDefinition(payload);
    return {
      type,
      key,
      name: camelize(key),
      get defaultValue() {
        return defaultValueForDefinition(typeDefinition);
      },
      get hasCustomDefaultValue() {
        return parseValueTypeDefault(typeDefinition) !== void 0;
      },
      reader: readers[type],
      writer: writers[type] || writers.default
    };
  }
  var defaultValuesByType = {
    get array() {
      return [];
    },
    boolean: false,
    number: 0,
    get object() {
      return {};
    },
    string: ""
  };
  var readers = {
    array(value) {
      const array = JSON.parse(value);
      if (!Array.isArray(array)) {
        throw new TypeError(`expected value of type "array" but instead got value "${value}" of type "${parseValueTypeDefault(array)}"`);
      }
      return array;
    },
    boolean(value) {
      return !(value == "0" || String(value).toLowerCase() == "false");
    },
    number(value) {
      return Number(value.replace(/_/g, ""));
    },
    object(value) {
      const object = JSON.parse(value);
      if (object === null || typeof object != "object" || Array.isArray(object)) {
        throw new TypeError(`expected value of type "object" but instead got value "${value}" of type "${parseValueTypeDefault(object)}"`);
      }
      return object;
    },
    string(value) {
      return value;
    }
  };
  var writers = {
    default: writeString,
    array: writeJSON,
    object: writeJSON
  };
  function writeJSON(value) {
    return JSON.stringify(value);
  }
  function writeString(value) {
    return `${value}`;
  }
  var Controller = class {
    constructor(context) {
      this.context = context;
    }
    static get shouldLoad() {
      return true;
    }
    static afterLoad(_identifier, _application) {
      return;
    }
    get application() {
      return this.context.application;
    }
    get scope() {
      return this.context.scope;
    }
    get element() {
      return this.scope.element;
    }
    get identifier() {
      return this.scope.identifier;
    }
    get targets() {
      return this.scope.targets;
    }
    get outlets() {
      return this.scope.outlets;
    }
    get classes() {
      return this.scope.classes;
    }
    get data() {
      return this.scope.data;
    }
    initialize() {
    }
    connect() {
    }
    disconnect() {
    }
    dispatch(eventName, { target = this.element, detail = {}, prefix = this.identifier, bubbles = true, cancelable = true } = {}) {
      const type = prefix ? `${prefix}:${eventName}` : eventName;
      const event = new CustomEvent(type, { detail, bubbles, cancelable });
      target.dispatchEvent(event);
      return event;
    }
  };
  Controller.blessings = [
    ClassPropertiesBlessing,
    TargetPropertiesBlessing,
    ValuePropertiesBlessing,
    OutletPropertiesBlessing
  ];
  Controller.targets = [];
  Controller.outlets = [];
  Controller.values = {};

  // js/lib/color.js
  var HEX = /^#[0-9a-f]{6}$/i;
  var shadeCache = /* @__PURE__ */ new Map();
  var isHex = (value) => typeof value === "string" && HEX.test(value);
  function hexToRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [n >> 16 & 255, n >> 8 & 255, n & 255];
  }
  function shade(hex, factor) {
    const key = `${hex}|${factor}`;
    let css = shadeCache.get(key);
    if (css) return css;
    let [r, g, b] = hexToRgb(hex);
    if (factor < 1) {
      r *= factor;
      g *= factor;
      b *= factor;
    } else {
      const t = factor - 1;
      r += (255 - r) * t;
      g += (255 - g) * t;
      b += (255 - b) * t;
    }
    css = `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
    shadeCache.set(key, css);
    return css;
  }
  function inkOn(hex) {
    const [r, g, b] = hexToRgb(hex);
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.6 ? "#16191b" : "#ffffff";
  }
  var clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  function toInt(value, lo, hi, fallback) {
    const n = parseInt(value, 10);
    return Number.isFinite(n) ? clamp(n, lo, hi) : fallback;
  }
  function toNumber(value, lo, hi, fallback) {
    const n = parseFloat(value);
    return Number.isFinite(n) ? clamp(n, lo, hi) : fallback;
  }

  // js/controllers/studio_controller.js
  var StudioController = class extends Controller {
    #unsubscribers = [];
    get studio() {
      return this.application.studio;
    }
    get design() {
      return this.studio.design;
    }
    subscribe(scopes, handler) {
      this.#unsubscribers.push(this.studio.subscribe(scopes, handler));
    }
    disconnect() {
      this.#unsubscribers.forEach((off) => off());
      this.#unsubscribers = [];
    }
  };

  // js/controllers/chip_controller.js
  var chip_controller_default = class extends StudioController {
    static targets = ["letter"];
    static values = { yarnId: Number, label: { type: String, default: "Yarn {letter}" } };
    connect() {
      this.subscribe("yarns", () => this.paint());
      this.paint();
    }
    yarnIdValueChanged() {
      this.paint();
    }
    paint() {
      const { palette } = this.design;
      const id = this.yarnIdValue;
      const color = palette.colorOf(id);
      const letter = palette.letterOf(id);
      this.element.style.background = color;
      this.element.style.color = inkOn(color);
      this.element.setAttribute("aria-label", this.labelValue.replace("{letter}", letter));
      if (this.hasLetterTarget) this.letterTarget.textContent = letter;
    }
  };

  // js/render/shapes.js
  function roundedRect(g, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    g.beginPath();
    g.moveTo(x + r, y);
    g.lineTo(x + w - r, y);
    g.arcTo(x + w, y, x + w, y + r, r);
    g.lineTo(x + w, y + h - r);
    g.arcTo(x + w, y + h, x + w - r, y + h, r);
    g.lineTo(x + r, y + h);
    g.arcTo(x, y + h, x, y + h - r, r);
    g.lineTo(x, y + r);
    g.arcTo(x, y, x + r, y, r);
    g.closePath();
  }

  // js/render/sprite-cache.js
  var MAX_SPRITES = 900;
  var SpriteCache = class {
    #sprites = /* @__PURE__ */ new Map();
    #dpr = 1;
    setPixelRatio(dpr) {
      if (dpr !== this.#dpr) {
        this.#dpr = dpr;
        this.#sprites.clear();
      }
    }
    clear() {
      this.#sprites.clear();
    }
    get(color, vertical, width, height, texture) {
      const key = `${color}${vertical ? "v" : "h"}${width.toFixed(1)}x${height.toFixed(1)}${texture ? "t" : ""}`;
      let sprite = this.#sprites.get(key);
      if (sprite) return sprite;
      if (this.#sprites.size > MAX_SPRITES) this.#sprites.clear();
      sprite = this.#draw(color, vertical, width, height, texture);
      this.#sprites.set(key, sprite);
      return sprite;
    }
    #draw(color, vertical, w, h, texture) {
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(w * this.#dpr));
      canvas.height = Math.max(1, Math.round(h * this.#dpr));
      const g = canvas.getContext("2d");
      g.scale(canvas.width / w, canvas.height / h);
      const inset = 0.4;
      const radius = Math.min(w, h) / 2 - inset;
      roundedRect(g, inset, inset, w - 2 * inset, h - 2 * inset, radius);
      const across = vertical ? g.createLinearGradient(0, 0, w, 0) : g.createLinearGradient(0, 0, 0, h);
      across.addColorStop(0, shade(color, 0.66));
      across.addColorStop(0.3, shade(color, 1.06));
      across.addColorStop(0.5, shade(color, 1.16));
      across.addColorStop(1, shade(color, 0.64));
      g.fillStyle = across;
      g.fill();
      g.save();
      g.clip();
      const length = vertical ? h : w;
      const edge = Math.min(0.5, Math.min(w, h) * 0.9 / length);
      const ends = vertical ? g.createLinearGradient(0, 0, 0, h) : g.createLinearGradient(0, 0, w, 0);
      ends.addColorStop(0, "rgba(0,0,0,.30)");
      ends.addColorStop(edge, "rgba(0,0,0,0)");
      ends.addColorStop(1 - edge, "rgba(0,0,0,0)");
      ends.addColorStop(1, "rgba(0,0,0,.30)");
      g.fillStyle = ends;
      g.fillRect(0, 0, w, h);
      if (texture && Math.min(w, h) >= 5) this.#drawTwist(g, vertical, w, h);
      g.restore();
      roundedRect(g, inset, inset, w - 2 * inset, h - 2 * inset, radius);
      g.strokeStyle = "rgba(0,0,0,.38)";
      g.lineWidth = 0.8;
      g.stroke();
      return canvas;
    }
    #drawTwist(g, vertical, w, h) {
      const thickness = Math.min(w, h);
      const pitch = Math.max(2.4, thickness * 0.5);
      const slant = thickness * 0.7;
      g.lineWidth = Math.max(0.5, thickness * 0.07);
      for (const [stroke, offset] of [["rgba(0,0,0,.20)", 0], ["rgba(255,255,255,.13)", pitch * 0.42]]) {
        g.strokeStyle = stroke;
        g.beginPath();
        if (vertical) {
          for (let y = -slant; y < h + slant; y += pitch) {
            g.moveTo(0, y + slant + offset);
            g.lineTo(w, y + offset);
          }
        } else {
          for (let x = -slant; x < w + slant; x += pitch) {
            g.moveTo(x + slant + offset, 0);
            g.lineTo(x + offset, h);
          }
        }
        g.stroke();
      }
    }
  };

  // js/render/cloth-renderer.js
  var MARGIN = { left: 50, right: 24, top: 30, heddle: 26, gap: 8, bottom: 40 };
  var INK = "rgba(230,236,240,.72)";
  var DEFAULT_BED = "#24272b";
  var WARP_OVER = 0;
  var WEFT_OVER = 1;
  var NOT_THROWN = 2;
  var EXPORT_LOGICAL_SCALE = 100;
  var EXPORT_MAX_SIDE = 8e3;
  var EXPORT_MAX_PIXELS = 4e7;
  var ClothRenderer = class {
    metrics = null;
    #canvas;
    #viewport;
    #ctx;
    #sprites = new SpriteCache();
    #dpr = 1;
    #frame = null;
    // what hit testing needs from the last render
    // `viewport` is the scrolling element the canvas sits in. A renderer made only for
    // exportImage can pass a detached canvas and null.
    constructor(canvas, viewport) {
      this.#canvas = canvas;
      this.#viewport = viewport;
      this.#ctx = canvas.getContext("2d");
    }
    clearSprites() {
      this.#sprites.clear();
    }
    /* ---- layout ---- */
    // Sizes and positions for `rowCount` picks at `scale` pixels per inch. With the loom, there is room
    // for the unwoven warp, the heddle and the dimension labels; without it, the cloth fills the image.
    #metrics(design, rowCount, scale, { withLoom, minHeight = 0 }) {
      const { loom } = design;
      const ends = Math.max(1, design.warpThreads.length);
      const cellW = scale / loom.epi;
      const cellH = scale / loom.ppi;
      if (!withLoom) {
        return {
          ends,
          scale,
          cellW,
          cellH,
          unwoven: 0,
          rows: rowCount,
          x0: 0,
          heddleY: 0,
          clothY: 0,
          width: ends * cellW,
          height: Math.max(minHeight, rowCount * cellH)
        };
      }
      const unwoven = clamp(scale * 0.8, 44, 120);
      const heddleY = MARGIN.top + unwoven;
      const clothY = heddleY + MARGIN.heddle + MARGIN.gap;
      return {
        ends,
        scale,
        cellW,
        cellH,
        unwoven,
        rows: rowCount,
        x0: MARGIN.left,
        heddleY,
        clothY,
        width: Math.ceil(MARGIN.left + ends * cellW + MARGIN.right),
        height: Math.ceil(Math.max(minHeight, clothY + rowCount * cellH + MARGIN.bottom))
      };
    }
    #screenMetrics(design, pending) {
      const { loom, view } = design;
      const ends = Math.max(1, design.warpThreads.length);
      const available = Math.max(220, this.#viewport.clientWidth - MARGIN.left - MARGIN.right);
      const scale = view.fit ? clamp(available / (ends / loom.epi), 12, 260) : view.zoom;
      const rows = design.cloth.length + (pending ? 1 : 0);
      return this.#metrics(design, rows, scale, { withLoom: true, minHeight: this.#viewport.clientHeight });
    }
    #resize({ width, height }) {
      let dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (width * dpr > 16e3 || height * dpr > 16e3) dpr = Math.min(16e3 / width, 16e3 / height);
      this.#dpr = dpr;
      this.#sprites.setPixelRatio(dpr);
      const pw = Math.round(width * dpr);
      const ph = Math.round(height * dpr);
      if (this.#canvas.width !== pw || this.#canvas.height !== ph) {
        this.#canvas.width = pw;
        this.#canvas.height = ph;
      }
      this.#canvas.style.width = `${width}px`;
      this.#canvas.style.height = `${height}px`;
    }
    #bed() {
      return getComputedStyle(this.#canvas).getPropertyValue("--bed").trim() || DEFAULT_BED;
    }
    /* ---- on screen ---- */
    // `pending` is the Weaver's current pick, if any. `nextShed` decides which ends are shown raised.
    render({ design, pending, nextShed, hoverRow = -1 }) {
      const m = this.#screenMetrics(design, pending);
      this.metrics = m;
      this.#resize(m);
      this.#frame = { pending: Boolean(pending), picks: design.cloth.length };
      const g = this.#ctx;
      g.setTransform(this.#dpr, 0, 0, this.#dpr, 0, 0);
      this.#paintScene(g, this.#sprites, m, { design, pending, nextShed, hoverRow, withLoom: true, bed: this.#bed() });
      this.#canvas.setAttribute("aria-label", `Woven cloth preview: ${m.ends} ends, ${design.cloth.length} picks`);
      return m;
    }
    /* ---- to an image ---- */
    // Draws the woven cloth to a new canvas and returns { canvas, pxPerInch, reduced }, or null if
    // there is nothing to draw. `withLoom` adds the unwoven warp, the heddle and the size labels.
    // The picture shrinks if the requested size would be larger than browsers can make.
    exportImage(design, { pxPerInch = 200, withLoom = false } = {}) {
      const rows = design.cloth.length;
      if (!rows || !design.warpThreads.length) return null;
      const m = this.#metrics(design, rows, EXPORT_LOGICAL_SCALE, { withLoom });
      const wanted = pxPerInch / EXPORT_LOGICAL_SCALE;
      const ratio = Math.min(
        wanted,
        EXPORT_MAX_SIDE / m.width,
        EXPORT_MAX_SIDE / m.height,
        Math.sqrt(EXPORT_MAX_PIXELS / (m.width * m.height))
      );
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(m.width * ratio));
      canvas.height = Math.max(1, Math.round(m.height * ratio));
      const g = canvas.getContext("2d");
      g.setTransform(ratio, 0, 0, ratio, 0, 0);
      const sprites = new SpriteCache();
      sprites.setPixelRatio(ratio);
      this.#paintScene(g, sprites, m, {
        design,
        pending: null,
        nextShed: design.cloth.nextShed(),
        hoverRow: -1,
        withLoom,
        bed: this.#bed()
      });
      return { canvas, pxPerInch: ratio * EXPORT_LOGICAL_SCALE, reduced: ratio < wanted - 1e-6 };
    }
    /* ---- painting ---- */
    #paintScene(g, sprites, m, { design, pending, nextShed, hoverRow, withLoom, bed }) {
      g.imageSmoothingEnabled = true;
      g.font = '12px "IBM Plex Mono", monospace';
      g.textBaseline = "middle";
      g.fillStyle = bed;
      g.fillRect(0, 0, m.width, m.height);
      if (!design.warpThreads.length) {
        g.fillStyle = INK;
        g.textAlign = "center";
        g.fillText("Add a block or stripe to the warp to begin.", m.width / 2, 60);
        return;
      }
      const { palette, loom, view } = design;
      const warpColors = design.warpThreads.map((id) => palette.colorOf(id));
      const rows = this.#rowsNewestFirst(design, pending);
      const grid = this.#buildGrid(loom, rows, m.ends, pending);
      const cx = { g, sprites, m, loom, palette, view, warpColors, rows, grid, bed };
      if (withLoom) {
        this.#paintUnwoven(cx);
        this.#paintHeddle(cx, nextShed);
      }
      this.#paintUnderYarn(cx);
      this.#paintWeftRuns(cx);
      this.#paintWarpRuns(cx);
      if (pending) this.#paintShuttle(cx, pending);
      if (hoverRow > 0 && hoverRow < design.cloth.length) this.#paintHover(cx, hoverRow, pending);
      if (withLoom) this.#paintDimensions(cx);
    }
    #rowsNewestFirst(design, pending) {
      const rows = [];
      if (pending) rows.push({ y: pending.spec.y, shed: pending.shed });
      const { picks } = design.cloth;
      for (let k = picks.length - 1; k >= 0; k--) rows.push({ y: picks[k].y, shed: picks[k].shed });
      return rows;
    }
    // One byte per cell: which yarn is on top there.
    #buildGrid(loom, rows, ends, pending) {
      const grid = new Uint8Array(rows.length * ends);
      const front = pending ? pending.progress * ends : 0;
      for (let r = 0; r < rows.length; r++) {
        for (let i = 0; i < ends; i++) {
          if (pending && r === 0) {
            const reached = pending.direction > 0 ? i < front : i >= ends - front;
            if (!reached) {
              grid[i] = NOT_THROWN;
              continue;
            }
          }
          grid[r * ends + i] = loom.warpOver(i, rows[r].shed) ? WARP_OVER : WEFT_OVER;
        }
      }
      return grid;
    }
    #paintUnwoven({ g, sprites, m, view, warpColors, loom }) {
      const warpWidth = m.cellW * loom.warpFill;
      for (let i = 0; i < m.ends; i++) {
        const x = m.x0 + i * m.cellW + (m.cellW - warpWidth) / 2;
        const length = m.unwoven + 6;
        g.drawImage(sprites.get(warpColors[i], true, warpWidth, length, view.texture), x, MARGIN.top, warpWidth, length);
      }
    }
    #paintHeddle({ g, m, loom, warpColors }, nextShed) {
      const x = m.x0 - 10;
      const width = m.ends * m.cellW + 20;
      const wood = g.createLinearGradient(0, m.heddleY, 0, m.heddleY + MARGIN.heddle);
      wood.addColorStop(0, "#b08a5c");
      wood.addColorStop(0.5, "#9a774c");
      wood.addColorStop(1, "#7c5d38");
      roundedRect(g, x, m.heddleY, width, MARGIN.heddle, 5);
      g.fillStyle = wood;
      g.fill();
      g.strokeStyle = "rgba(0,0,0,.45)";
      g.lineWidth = 1;
      g.stroke();
      const midY = m.heddleY + MARGIN.heddle / 2;
      const detailed = m.cellW >= 5;
      const radius = Math.min(m.cellW * 0.3, 5.5);
      for (let i = 0; i < m.ends; i++) {
        const cx = m.x0 + i * m.cellW + m.cellW / 2;
        if (detailed) {
          if (loom.isHole(i)) {
            g.beginPath();
            g.arc(cx, midY, radius + 1.2, 0, Math.PI * 2);
            g.fillStyle = "#2a1f14";
            g.fill();
            g.beginPath();
            g.arc(cx, midY, radius - 0.4, 0, Math.PI * 2);
            g.fillStyle = warpColors[i];
            g.fill();
          } else {
            const slot = Math.max(1.6, radius * 1.05);
            g.fillStyle = "#2a1f14";
            g.fillRect(cx - slot / 2 - 1, m.heddleY + 1.5, slot + 2, MARGIN.heddle - 3);
            g.fillStyle = warpColors[i];
            g.fillRect(cx - slot / 2, m.heddleY + 2.5, slot, MARGIN.heddle - 5);
          }
        }
        if (loom.warpOver(i, nextShed)) {
          g.fillStyle = "#59bcc7";
          const tick = detailed ? Math.max(2, m.cellW * 0.44) : Math.max(1, m.cellW);
          g.fillRect(detailed ? cx - tick / 2 : m.x0 + i * m.cellW, m.heddleY - 3, tick, 2.5);
        }
      }
    }
    // Pass 1: the yarn passing underneath in each cell, darkened, so gaps between threads read as depth.
    #paintUnderYarn({ g, m, loom, palette, warpColors, rows, grid }) {
      const warpWidth = m.cellW * loom.warpFill;
      const weftHeight = m.cellH * loom.weftFill;
      for (let r = 0; r < rows.length; r++) {
        const rowY = m.clothY + r * m.cellH;
        const weftY = rowY + (m.cellH - weftHeight) / 2;
        const weftColor = shade(palette.colorOf(rows[r].y), 0.5);
        for (let i = 0; i < m.ends; i++) {
          const cell = grid[r * m.ends + i];
          if (cell === NOT_THROWN) continue;
          const x = m.x0 + i * m.cellW;
          if (cell === WARP_OVER) {
            g.fillStyle = weftColor;
            g.fillRect(x, weftY, m.cellW, weftHeight);
          } else {
            g.fillStyle = shade(warpColors[i], 0.5);
            g.fillRect(x + (m.cellW - warpWidth) / 2, rowY, warpWidth, m.cellH);
          }
        }
      }
    }
    // Pass 2: weft over warp, one segment per run of cells.
    #paintWeftRuns({ g, sprites, m, loom, palette, view, rows, grid }) {
      const weftHeight = m.cellH * loom.weftFill;
      for (let r = 0; r < rows.length; r++) {
        const y = m.clothY + r * m.cellH + (m.cellH - weftHeight) / 2;
        const color = palette.colorOf(rows[r].y);
        let i = 0;
        while (i < m.ends) {
          if (grid[r * m.ends + i] !== WEFT_OVER) {
            i++;
            continue;
          }
          let j = i;
          while (j < m.ends && grid[r * m.ends + j] === WEFT_OVER) j++;
          const w = (j - i) * m.cellW;
          g.drawImage(sprites.get(color, false, w, weftHeight, view.texture), m.x0 + i * m.cellW, y, w, weftHeight);
          i = j;
        }
      }
    }
    // Pass 3: warp over weft. Cells the shuttle has not reached count as warp, so the ends stay straight.
    #paintWarpRuns({ g, sprites, m, loom, view, warpColors, rows, grid }) {
      const warpWidth = m.cellW * loom.warpFill;
      for (let i = 0; i < m.ends; i++) {
        const x = m.x0 + i * m.cellW + (m.cellW - warpWidth) / 2;
        let r = 0;
        while (r < rows.length) {
          if (grid[r * m.ends + i] === WEFT_OVER) {
            r++;
            continue;
          }
          let q = r;
          while (q < rows.length && grid[q * m.ends + i] !== WEFT_OVER) q++;
          const h = (q - r) * m.cellH;
          g.drawImage(sprites.get(warpColors[i], true, warpWidth, h, view.texture), x, m.clothY + r * m.cellH, warpWidth, h);
          r = q;
        }
      }
    }
    #paintShuttle({ g, m, palette }, pending) {
      const front = pending.progress * m.ends;
      const x = pending.direction > 0 ? m.x0 + front * m.cellW : m.x0 + (m.ends - front) * m.cellW;
      const w = clamp(m.cellW * 3, 22, 48);
      const h = clamp(m.cellH * 1.15, 9, 18);
      const y = m.clothY + m.cellH / 2 - h / 2;
      roundedRect(g, x - w / 2, y, w, h, h / 2);
      g.fillStyle = "#3b2b1b";
      g.fill();
      roundedRect(g, x - w / 2 + 2, y + 2, w - 4, h - 4, (h - 4) / 2);
      g.fillStyle = palette.colorOf(pending.spec.y);
      g.fill();
      g.strokeStyle = "rgba(255,255,255,.35)";
      g.lineWidth = 1;
      g.stroke();
    }
    // Shows what a click on this row would unweave: every pick newer than it.
    #paintHover({ g, m }, hoverRow, pending) {
      const r = hoverRow + (pending ? 1 : 0);
      const y = m.clothY + r * m.cellH;
      const left = m.x0;
      const width = m.ends * m.cellW;
      g.fillStyle = "rgba(235,90,70,.30)";
      g.fillRect(left - 4, m.clothY, width + 8, y - m.clothY);
      g.strokeStyle = "#ff8a78";
      g.lineWidth = 2;
      g.setLineDash([6, 4]);
      g.beginPath();
      g.moveTo(left - 8, y);
      g.lineTo(left + width + 8, y);
      g.stroke();
      g.setLineDash([]);
      const label = `Unweave ${hoverRow} pick${hoverRow > 1 ? "s" : ""}`;
      g.textAlign = "left";
      const labelWidth = g.measureText(label).width + 14;
      g.fillStyle = "rgba(20,20,22,.88)";
      roundedRect(g, left + 6, y - 26, labelWidth, 20, 5);
      g.fill();
      g.fillStyle = "#ffd0c8";
      g.fillText(label, left + 13, y - 16);
    }
    #paintDimensions({ g, m, loom, bed }) {
      g.strokeStyle = INK;
      g.fillStyle = INK;
      g.lineWidth = 1;
      const left = m.x0;
      const right = left + m.ends * m.cellW;
      const y = 14;
      g.beginPath();
      g.moveTo(left, y);
      g.lineTo(right, y);
      g.moveTo(left, y - 4);
      g.lineTo(left, y + 4);
      g.moveTo(right, y - 4);
      g.lineTo(right, y + 4);
      g.stroke();
      this.#label(g, `${(m.ends / loom.epi).toFixed(1)} in`, (left + right) / 2, y, bed);
      if (m.rows > 0) {
        const x = left - 16;
        const top = m.clothY;
        const bottom = m.clothY + m.rows * m.cellH;
        g.beginPath();
        g.moveTo(x, top);
        g.lineTo(x, bottom);
        g.moveTo(x - 4, top);
        g.lineTo(x + 4, top);
        g.moveTo(x - 4, bottom);
        g.lineTo(x + 4, bottom);
        g.stroke();
        const text = `${(m.rows / loom.ppi).toFixed(1)} in`;
        if (bottom - top > g.measureText(text).width + 16) {
          g.save();
          g.translate(x - 10, (top + bottom) / 2);
          g.rotate(-Math.PI / 2);
          this.#label(g, text, 0, 0, bed);
          g.restore();
        }
      }
    }
    #label(g, text, x, y, background) {
      g.textAlign = "center";
      const width = g.measureText(text).width + 10;
      g.fillStyle = background;
      g.fillRect(x - width / 2, y - 8, width, 16);
      g.fillStyle = INK;
      g.fillText(text, x, y);
    }
    /* ---- pointer ---- */
    // Which woven pick is under the pointer: 0 is the newest, or -1 for none.
    rowAt(clientX, clientY) {
      const m = this.metrics;
      if (!m || !this.#frame) return -1;
      const rect = this.#canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      if (x < m.x0 - 6 || x > m.x0 + m.ends * m.cellW + 6 || y < m.clothY) return -1;
      const row = Math.floor((y - m.clothY) / m.cellH) - (this.#frame.pending ? 1 : 0);
      return row >= 0 && row < this.#frame.picks ? row : -1;
    }
  };

  // js/controllers/cloth_controller.js
  var cloth_controller_default = class extends StudioController {
    static targets = ["canvas"];
    #renderer = null;
    #hoverRow = -1;
    #drawQueued = false;
    #resizeObserver = null;
    connect() {
      this.#renderer = new ClothRenderer(this.canvasTarget, this.element);
      this.subscribe(["yarns", "warp", "weft", "loom", "view", "cloth", "weaver"], () => this.#schedule());
      this.#resizeObserver = new ResizeObserver(() => this.#schedule());
      this.#resizeObserver.observe(this.element);
      document.fonts?.ready.then(() => this.#schedule());
      this.#draw();
    }
    disconnect() {
      this.#resizeObserver?.disconnect();
      super.disconnect();
    }
    // Several changes in one frame cost one redraw.
    #schedule() {
      if (this.#drawQueued) return;
      this.#drawQueued = true;
      requestAnimationFrame(() => {
        this.#drawQueued = false;
        this.#draw();
      });
    }
    #draw() {
      const { studio, design } = this;
      const metrics = this.#renderer.render({
        design,
        pending: studio.weaver.current,
        nextShed: studio.nextShed,
        hoverRow: this.#hoverRow
      });
      if (metrics.scale !== studio.measuredScale) studio.reportScale(metrics.scale);
    }
    hover(event) {
      const row = this.#renderer.rowAt(event.clientX, event.clientY);
      if (row === this.#hoverRow) return;
      this.#hoverRow = row;
      this.canvasTarget.style.cursor = row > 0 ? "pointer" : "default";
      this.#schedule();
    }
    leave() {
      if (this.#hoverRow === -1) return;
      this.#hoverRow = -1;
      this.#schedule();
    }
    click(event) {
      const row = this.#renderer.rowAt(event.clientX, event.clientY);
      if (row <= 0) return;
      this.#hoverRow = -1;
      this.studio.unweaveNewest(row);
    }
  };

  // js/controllers/export_controller.js
  var FILE_NAME = "rigid-heddle-cloth.png";
  var export_controller_default = class extends StudioController {
    static targets = ["size", "loom", "preview", "image", "hint"];
    #previewUrl = null;
    disconnect() {
      this.#revokePreview();
      super.disconnect();
    }
    async save() {
      const made = await this.#make();
      if (!made) return;
      const link = document.createElement("a");
      link.href = this.#previewUrl;
      link.download = FILE_NAME;
      document.body.append(link);
      link.click();
      link.remove();
      this.studio.say(`Exported ${FILE_NAME}, ${made.width} \xD7 ${made.height} px.`);
    }
    async copy() {
      const made = await this.#make();
      if (!made) return;
      try {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": made.blob })]);
        this.studio.say("Copied the image. Paste it into a document or message.");
      } catch {
        this.studio.say("This page cannot use the clipboard here. Right-click or long-press the preview to save the image.");
      }
    }
    async #make() {
      const renderer = new ClothRenderer(document.createElement("canvas"), null);
      const out = renderer.exportImage(this.design, {
        pxPerInch: Number(this.sizeTarget.value),
        withLoom: this.loomTarget.checked
      });
      if (!out) {
        this.studio.say("Weave some picks first, then export.");
        return null;
      }
      const blob = await new Promise((resolve) => out.canvas.toBlob(resolve, "image/png"));
      if (!blob) {
        this.studio.say("The browser could not make that image. Try a smaller size.");
        return null;
      }
      const made = { blob, width: out.canvas.width, height: out.canvas.height };
      this.#showPreview(blob, out, made);
      return made;
    }
    #showPreview(blob, out, { width, height }) {
      this.#revokePreview();
      this.#previewUrl = URL.createObjectURL(blob);
      this.imageTarget.src = this.#previewUrl;
      this.imageTarget.alt = `Exported cloth, ${width} by ${height} pixels`;
      this.hintTarget.textContent = `${width} \xD7 ${height} px at ${Math.round(out.pxPerInch)} px per inch.` + (out.reduced ? " Reduced from the size you chose to stay within browser limits." : "");
      this.previewTarget.hidden = false;
    }
    #revokePreview() {
      if (this.#previewUrl) URL.revokeObjectURL(this.#previewUrl);
      this.#previewUrl = null;
    }
  };

  // js/controllers/loom_controller.js
  var loom_controller_default = class extends StudioController {
    static targets = [
      "epi",
      "ppi",
      "ppiOut",
      "warpFill",
      "warpFillOut",
      "weftFill",
      "weftFillOut",
      "firstThread",
      "firstShed"
    ];
    connect() {
      this.subscribe("loom", () => this.sync());
      this.sync();
    }
    // Copies the model into the controls, leaving alone a control the person is typing in.
    sync() {
      const loom = this.design.loom;
      this.#set(this.epiTarget, loom.epi);
      this.#set(this.ppiTarget, loom.ppi);
      this.#set(this.warpFillTarget, Math.round(loom.warpFill * 100));
      this.#set(this.weftFillTarget, Math.round(loom.weftFill * 100));
      this.#set(this.firstThreadTarget, loom.firstThread);
      this.#set(this.firstShedTarget, loom.firstShed);
      this.ppiOutTarget.textContent = `${loom.ppi} picks/in`;
      this.warpFillOutTarget.textContent = `${Math.round(loom.warpFill * 100)}%`;
      this.weftFillOutTarget.textContent = `${Math.round(loom.weftFill * 100)}%`;
    }
    #set(input, value) {
      if (document.activeElement !== input) input.value = value;
    }
    setEpi({ target }) {
      this.studio.setLoom({ epi: target.value });
    }
    setPpi({ target }) {
      this.studio.setLoom({ ppi: target.value });
    }
    setWarpFill({ target }) {
      this.studio.setLoom({ warpFill: target.value / 100 });
    }
    setWeftFill({ target }) {
      this.studio.setLoom({ weftFill: target.value / 100 });
    }
    setFirstThread({ target }) {
      this.studio.setLoom({ firstThread: target.value });
    }
    setFirstShed({ target }) {
      this.studio.setFirstShed(target.value);
    }
  };

  // js/controllers/picker_controller.js
  var picker_controller_default = class extends StudioController {
    static targets = ["grid", "chip"];
    #anchor = null;
    #onPick = null;
    open({ detail: { anchor, current, onPick } }) {
      this.close();
      this.#anchor = anchor;
      this.#onPick = onPick;
      const { palette } = this.design;
      const chips = palette.yarns.map((yarn) => {
        const chip = this.chipTarget.content.firstElementChild.cloneNode(true);
        chip.dataset.chipYarnIdValue = yarn.id;
        chip.dataset.pickerYarnParam = yarn.id;
        chip.setAttribute("aria-pressed", String(yarn.id === current));
        return chip;
      });
      this.gridTarget.replaceChildren(...chips);
      this.element.hidden = false;
      this.#position(anchor);
      (this.gridTarget.querySelector("[aria-pressed=true]") ?? this.gridTarget.querySelector("button"))?.focus();
    }
    choose({ params: { yarn } }) {
      const callback = this.#onPick;
      this.close();
      callback?.(yarn);
    }
    newYarn() {
      const callback = this.#onPick;
      this.close();
      callback?.(this.studio.addYarn().id);
    }
    close() {
      this.element.hidden = true;
      this.#onPick = null;
    }
    // Close on a press outside the popover, or on Escape (returning focus to where it came from).
    outside(event) {
      if (this.element.hidden) return;
      if (!this.element.contains(event.target) && !this.#anchor?.contains(event.target)) this.close();
    }
    key(event) {
      if (this.element.hidden || event.key !== "Escape") return;
      const anchor = this.#anchor;
      this.close();
      anchor?.focus();
    }
    #position(anchor) {
      const rect = anchor.getBoundingClientRect();
      const { offsetWidth: width, offsetHeight: height } = this.element;
      const left = Math.min(Math.max(rect.left, 8), window.innerWidth - width - 8);
      const below = rect.bottom + 6;
      const top = below + height > window.innerHeight ? Math.max(8, rect.top - height - 6) : below;
      this.element.style.left = `${left}px`;
      this.element.style.top = `${top}px`;
    }
  };

  // js/data/presets.js
  var PRESETS = [
    {
      name: "Gingham",
      yarns: ["#efe9dc", "#2c5b8f"],
      warp: { times: 5, sections: [[1, [[0, 8], [1, 8]]]] },
      weft: { sections: [[1, [[0, 8], [1, 8]]]] },
      epi: 10,
      ppi: 10,
      length: 8
    },
    {
      name: "Log cabin",
      yarns: ["#ece6d6", "#1f2f55"],
      warp: { times: 5, sections: [[4, [[0, 1], [1, 1]]], [4, [[1, 1], [0, 1]]]] },
      weft: { sections: [[4, [[0, 1], [1, 1]]], [4, [[1, 1], [0, 1]]]] },
      epi: 10,
      ppi: 10,
      length: 8
    },
    {
      name: "Two-by-two check",
      yarns: ["#e9e4d6", "#2e3033"],
      warp: { times: 20, sections: [[1, [[0, 2], [1, 2]]]] },
      weft: { sections: [[1, [[0, 2], [1, 2]]]] },
      epi: 10,
      ppi: 10,
      length: 6
    },
    {
      name: "Rainbow, warp-faced",
      yarns: ["#c8372d", "#e2822b", "#e8c13a", "#4f8f4e", "#2f6fa8", "#7a4a9a", "#efe6d3"],
      warp: { times: 2, sections: [[1, [[0, 6], [1, 6], [2, 6], [3, 6], [4, 6], [5, 6]]]] },
      weft: { sections: [[1, [[6, 1]]]] },
      epi: 10,
      ppi: 7,
      length: 6
    },
    {
      name: "Autumn plaid",
      yarns: ["#2f4a35", "#7a2a35", "#d3a53a", "#e6dcc4"],
      warp: { times: 3, sections: [[1, [[0, 12], [1, 6], [0, 2], [2, 2], [0, 2], [1, 6], [3, 2]]]] },
      weft: { sections: [[1, [[0, 12], [1, 6], [0, 2], [2, 2], [0, 2], [1, 6], [3, 2]]]] },
      epi: 10,
      ppi: 10,
      length: 9.6
    },
    {
      name: "Blue ombre",
      yarns: ["#14305a", "#2a5a8f", "#4d84b5", "#7fadd0", "#b3d2e6", "#e2eef5"],
      warp: { times: 1, mirror: true, sections: [[1, [[0, 8], [1, 8], [2, 8], [3, 8], [4, 8], [5, 8]]]] },
      weft: { sections: [[1, [[2, 1]]]] },
      epi: 10,
      ppi: 10,
      length: 8
    }
  ];

  // js/controllers/presets_controller.js
  var presets_controller_default = class extends StudioController {
    static targets = ["item"];
    connect() {
      PRESETS.forEach((preset, index) => {
        const button = this.itemTarget.content.firstElementChild.cloneNode(true);
        button.textContent = preset.name;
        button.dataset.presetsIndexParam = index;
        this.element.append(button);
      });
    }
    load({ params: { index } }) {
      this.studio.loadPreset(PRESETS[index]);
    }
  };

  // js/lib/strip.js
  function stripGradient(threads, colorOf) {
    if (!threads.length) return "none";
    const runs = [];
    for (const id of threads) {
      const last = runs[runs.length - 1];
      if (last && last[0] === id) last[1]++;
      else runs.push([id, 1]);
    }
    let position = 0;
    const stops = runs.map(([id, length]) => {
      const from = (position / threads.length * 100).toFixed(3);
      position += length;
      const to = (position / threads.length * 100).toFixed(3);
      return `${colorOf(id)} ${from}% ${to}%`;
    });
    return `linear-gradient(to right,${stops.join(",")})`;
  }

  // js/models/limits.js
  var MAX_ENDS = 1200;
  var MAX_PICKS = 4e3;
  var INSTANT = 61;

  // js/controllers/sequence_controller.js
  var sequence_controller_default = class extends StudioController {
    static targets = ["sections", "times", "mirror", "fitInches", "strip", "total"];
    static values = { kind: String };
    connect() {
      this.subscribe([this.kindValue, "yarns", "loom"], ({ scope, structure }) => {
        if (structure || scope === "design") this.render();
        else this.refresh();
      });
      this.render();
    }
    get sequence() {
      return this.design[this.kindValue];
    }
    get unit() {
      return this.kindValue === "warp" ? "ends" : "picks";
    }
    /* ---- drawing the editor ---- */
    render() {
      const sectionTemplate = document.getElementById("seq-section-template");
      const stripeTemplate = document.getElementById("seq-stripe-template");
      const { sections } = this.sequence;
      const nodes = sections.map((section, si) => {
        const el = sectionTemplate.content.firstElementChild.cloneNode(true);
        el.querySelector("[data-role=repeat]").value = section.rep;
        el.querySelector("[data-role=repeat]").setAttribute("aria-label", `${this.kindValue} section ${si + 1} repeats`);
        el.querySelector("[data-role=up]").disabled = si === 0;
        el.querySelector("[data-role=down]").disabled = si === sections.length - 1;
        this.#setParams(el, { section: si });
        const stripes = el.querySelector("[data-role=stripes]");
        const addButton = stripes.firstElementChild;
        section.stripes.forEach((stripe, ti) => {
          const node = stripeTemplate.content.firstElementChild.cloneNode(true);
          node.querySelector("[data-controller~=chip]").dataset.chipYarnIdValue = stripe.y;
          const count = node.querySelector("[data-role=count]");
          count.value = stripe.n;
          count.setAttribute("aria-label", `${this.kindValue} section ${si + 1} stripe ${ti + 1} ${this.unit}`);
          this.#setParams(node, { section: si, stripe: ti });
          stripes.insertBefore(node, addButton);
        });
        return el;
      });
      if (nodes.length) {
        this.sectionsTarget.replaceChildren(...nodes);
      } else {
        const empty = document.createElement("p");
        empty.className = "muted small-text spaced";
        empty.textContent = "No sections yet.";
        this.sectionsTarget.replaceChildren(empty);
      }
      this.refresh();
    }
    // Updates the numbers and previews without touching inputs the person may be typing in.
    refresh() {
      const { design, sequence, unit } = this;
      this.sectionsTarget.querySelectorAll("[data-role=count-label]").forEach((el, si) => {
        el.textContent = `${sequence.sectionLength(si)} ${unit}`;
      });
      const threads = this.kindValue === "warp" ? design.warpThreads : design.weftThreads;
      this.stripTarget.style.background = stripGradient(threads, (id) => design.palette.colorOf(id));
      this.totalTarget.textContent = this.#summary(threads.length);
      if (this.hasTimesTarget && document.activeElement !== this.timesTarget) this.timesTarget.value = sequence.times;
      if (this.hasMirrorTarget) this.mirrorTarget.checked = sequence.mirror;
    }
    #summary(count) {
      const { design } = this;
      if (this.kindValue === "warp") {
        if (!count) return "The warp is empty.";
        const limit = design.warpTruncated ? ` Limited to ${MAX_ENDS} ends.` : "";
        return `${count} ends, ${design.warpWidth.toFixed(1)} in wide at ${design.loom.epi} ends per inch.${limit}`;
      }
      if (!count) return "The weft sequence is empty.";
      return `${count} picks per loop, ${(count / design.loom.ppi).toFixed(1)} in at ${design.loom.ppi} picks per inch.`;
    }
    #setParams(root, params) {
      for (const el of root.querySelectorAll("[data-action]")) {
        for (const [name, value] of Object.entries(params)) {
          el.setAttribute(`data-sequence-${name}-param`, value);
        }
      }
    }
    #edit(change, structure = false) {
      this.studio.editSequence(this.kindValue, change, { structure });
    }
    /* ---- adding sections ---- */
    addBlock() {
      this.#edit((s) => s.addBlock(this.design.activeYarn), true);
    }
    addRepeat() {
      const { palette, activeYarn } = this.design;
      const other = palette.yarns.find((y) => y.id !== activeYarn) ?? palette.first;
      this.#edit((s) => s.addRepeat(activeYarn, other.id), true);
    }
    copyFromWarp() {
      this.studio.copyWarpToWeft();
    }
    /* ---- editing a section ---- */
    setRepeat({ params: { section }, target }) {
      this.#edit((s) => s.setRepeat(section, target.value));
    }
    moveUp({ params: { section } }) {
      this.#edit((s) => s.moveSection(section, -1), true);
    }
    moveDown({ params: { section } }) {
      this.#edit((s) => s.moveSection(section, 1), true);
    }
    duplicate({ params: { section } }) {
      this.#edit((s) => s.duplicateSection(section), true);
    }
    remove({ params: { section } }) {
      this.#edit((s) => s.removeSection(section), true);
    }
    addStripe({ params: { section } }) {
      this.#edit((s) => s.addStripe(section, this.design.activeYarn), true);
    }
    /* ---- editing a stripe ---- */
    setCount({ params: { section, stripe }, target }) {
      this.#edit((s) => s.setCount(section, stripe, target.value));
    }
    removeStripe({ params: { section, stripe } }) {
      this.#edit((s) => s.removeStripe(section, stripe), true);
    }
    pickYarn({ params: { section, stripe }, currentTarget }) {
      const current = this.sequence.sections[section]?.stripes[stripe]?.y;
      this.dispatch("open", {
        prefix: "picker",
        target: window,
        detail: {
          anchor: currentTarget,
          current,
          onPick: (id) => this.#edit((s) => s.setYarn(section, stripe, id), true)
        }
      });
    }
    /* ---- whole-sequence options ---- */
    setTimes({ target }) {
      this.#edit((s) => s.setTimes(target.value));
    }
    setMirror({ target }) {
      this.#edit((s) => {
        s.mirror = target.checked;
      });
    }
    fit() {
      if (!this.sequence.passLength) {
        this.studio.say("Add warp stripes first.");
        return;
      }
      const inches = toNumber(this.fitInchesTarget.value, 1, 60, 8);
      this.#edit((s) => s.fitTo(inches * this.design.loom.epi, MAX_ENDS));
    }
  };

  // js/controllers/status_controller.js
  var HINT = "Click any row in the cloth to unweave back to it.";
  var status_controller_default = class extends StudioController {
    #timer = 0;
    connect() {
      this.element.textContent = HINT;
      this.subscribe("message", ({ message }) => {
        this.element.textContent = message;
        clearTimeout(this.#timer);
        this.#timer = setTimeout(() => {
          this.element.textContent = HINT;
        }, 7e3);
      });
    }
    disconnect() {
      clearTimeout(this.#timer);
      super.disconnect();
    }
  };

  // js/controllers/view_controller.js
  var view_controller_default = class extends StudioController {
    static targets = ["fit", "texture", "zoom", "zoomOut"];
    connect() {
      this.subscribe(["view", "scale"], () => this.sync());
      this.sync();
    }
    sync() {
      const { view } = this.design;
      const shown = Math.round(view.fit ? this.studio.measuredScale || view.zoom : view.zoom);
      this.fitTarget.checked = view.fit;
      this.textureTarget.checked = view.texture;
      this.zoomTarget.disabled = view.fit;
      this.zoomTarget.value = shown;
      this.zoomOutTarget.textContent = `${shown} px/in`;
    }
    // Turning fit off keeps the zoom the cloth was just shown at, so nothing jumps.
    setFit({ target }) {
      const patch = { fit: target.checked };
      if (!target.checked && this.studio.measuredScale) patch.zoom = Math.round(this.studio.measuredScale);
      this.studio.setView(patch);
    }
    setZoom({ target }) {
      this.studio.setView({ zoom: target.value });
    }
    setTexture({ target }) {
      this.studio.setView({ texture: target.checked });
    }
  };

  // js/models/loom.js
  var HEDDLE_UP = 0;
  var HEDDLE_DOWN = 1;
  var Loom = class {
    epi = 10;
    // ends per inch (the heddle's dent count when every slot and hole is threaded)
    ppi = 10;
    // picks per inch (how hard the weaver beats)
    warpFill = 0.9;
    // warp yarn thickness as a share of the space between ends
    weftFill = 0.9;
    // weft yarn thickness as a share of the space between picks
    firstThread = "hole";
    // whether the first end is in a hole or a slot
    firstShed = "up";
    // which shed the first pick uses
    constructor(settings = {}) {
      this.update(settings);
    }
    update(patch) {
      if ("epi" in patch) this.epi = toNumber(patch.epi, 3, 40, this.epi);
      if ("ppi" in patch) this.ppi = toInt(patch.ppi, 4, 32, this.ppi);
      if ("warpFill" in patch) this.warpFill = toNumber(patch.warpFill, 0.4, 1, this.warpFill);
      if ("weftFill" in patch) this.weftFill = toNumber(patch.weftFill, 0.4, 1, this.weftFill);
      if (patch.firstThread === "hole" || patch.firstThread === "slot") this.firstThread = patch.firstThread;
      if (patch.firstShed === "up" || patch.firstShed === "down") this.firstShed = patch.firstShed;
      return this;
    }
    get startShed() {
      return this.firstShed === "up" ? HEDDLE_UP : HEDDLE_DOWN;
    }
    isHole(i) {
      return i % 2 === 0 === (this.firstThread === "hole");
    }
    // True when end `i` is raised in this shed, so the weft passes under it.
    warpOver(i, shed) {
      return shed === HEDDLE_UP ? this.isHole(i) : !this.isHole(i);
    }
    toJSON() {
      const { epi, ppi, warpFill, weftFill, firstThread, firstShed } = this;
      return { epi, ppi, warpFill, weftFill, firstThread, firstShed };
    }
  };

  // js/controllers/weaving_controller.js
  var weaving_controller_default = class extends StudioController {
    static targets = [
      "stats",
      "brush",
      "brushTemplate",
      "count",
      "same",
      "nextShed",
      "undo",
      "undo10",
      "redo",
      "clear",
      "play",
      "finish",
      "stop",
      "length",
      "speed",
      "speedOut"
    ];
    connect() {
      this.subscribe(["cloth", "weaver", "warp", "loom", "view", "length", "brush", "yarns"], ({ scope, structure }) => {
        if (scope === "design" || scope === "brush" || structure) this.renderBrush();
        this.update();
      });
      this.renderBrush();
      this.update();
    }
    /* ---- showing state ---- */
    renderBrush() {
      const { palette, activeYarn } = this.design;
      const chips = palette.yarns.map((yarn) => {
        const chip = this.brushTemplateTarget.content.firstElementChild.cloneNode(true);
        chip.dataset.chipYarnIdValue = yarn.id;
        chip.dataset.weavingYarnParam = yarn.id;
        chip.setAttribute("aria-pressed", String(yarn.id === activeYarn));
        return chip;
      });
      this.brushTarget.replaceChildren(...chips);
    }
    update() {
      const { design, studio } = this;
      const { cloth, view } = design;
      const busy = studio.weaver.busy;
      const running = studio.weaver.running;
      this.statsTarget.textContent = `${design.warpThreads.length} ends \xB7 ${design.warpWidth.toFixed(1)} in wide \xB7 ${cloth.length} picks \xB7 ${design.clothLength.toFixed(1)} in long`;
      this.nextShedTarget.textContent = `Next: ${studio.nextShed === HEDDLE_UP ? "heddle up, holes raised" : "heddle down, slots raised"}`;
      this.undoTarget.disabled = !cloth.length && !busy;
      this.undo10Target.disabled = !cloth.length;
      this.clearTarget.disabled = !cloth.length && !busy;
      this.redoTarget.disabled = !cloth.redoStack.length;
      this.stopTarget.disabled = !busy;
      this.finishTarget.disabled = !busy;
      this.playTarget.textContent = running ? "Pause" : busy ? "Resume" : "Weave sequence";
      this.sameTarget.checked = studio.repeatShed;
      this.speedOutTarget.textContent = view.instant ? "instant" : `${view.speed} picks/s`;
      if (document.activeElement !== this.lengthTarget) this.lengthTarget.value = design.length;
      if (document.activeElement !== this.speedTarget) this.speedTarget.value = view.speed;
    }
    /* ---- actions ---- */
    pickBrush({ params: { yarn } }) {
      this.studio.setActiveYarn(yarn);
    }
    setSame({ target }) {
      this.studio.setRepeatShed(target.checked);
    }
    throw() {
      this.studio.throwPicks(this.countTarget.value);
    }
    undo() {
      this.studio.undo(1);
    }
    undoTen() {
      this.studio.undo(10);
    }
    redo() {
      this.studio.redo(1);
    }
    clear() {
      this.studio.unweaveAll();
    }
    play() {
      this.studio.togglePlay();
    }
    finish() {
      this.studio.finish();
    }
    stop() {
      this.studio.stop();
    }
    setLength({ target }) {
      this.studio.setLength(target.value);
    }
    setSpeed({ target }) {
      this.studio.setView({ speed: target.value });
    }
    // Ctrl or Cmd+Z undoes a pick, with Shift (or Ctrl+Y) it redoes. Typing fields keep their own undo.
    shortcut(event) {
      if (event.target.closest("input, select, textarea")) return;
      if (!(event.ctrlKey || event.metaKey)) return;
      const key = event.key.toLowerCase();
      if (key === "z") {
        event.preventDefault();
        if (event.shiftKey) this.studio.redo(1);
        else this.studio.undo(1);
      } else if (key === "y") {
        event.preventDefault();
        this.studio.redo(1);
      }
    }
  };

  // js/controllers/yarns_controller.js
  var yarns_controller_default = class extends StudioController {
    static targets = ["list", "row"];
    connect() {
      this.subscribe("yarns", ({ scope, structure }) => {
        if (structure || scope === "design") this.render();
        else this.updateReadouts();
      });
      this.render();
    }
    render() {
      const { palette } = this.design;
      const rows = palette.yarns.map((yarn) => {
        const row = this.rowTarget.content.firstElementChild.cloneNode(true);
        const letter = palette.letterOf(yarn.id);
        row.dataset.yarnId = yarn.id;
        row.querySelector("[data-role=letter]").textContent = letter;
        const input = row.querySelector("input");
        input.value = yarn.color;
        input.setAttribute("aria-label", `Color of yarn ${letter}`);
        input.dataset.yarnsIdParam = yarn.id;
        const remove = row.querySelector("button");
        remove.dataset.yarnsIdParam = yarn.id;
        remove.setAttribute("aria-label", `Remove yarn ${letter}`);
        remove.disabled = palette.size <= 1;
        row.querySelector("[data-role=hex]").textContent = yarn.color;
        return row;
      });
      this.listTarget.replaceChildren(...rows);
    }
    // Colors changed but the list did not: update text without rebuilding, so the open color picker stays open.
    updateReadouts() {
      const { palette } = this.design;
      for (const row of this.listTarget.children) {
        row.querySelector("[data-role=hex]").textContent = palette.colorOf(Number(row.dataset.yarnId));
      }
    }
    add() {
      this.studio.addYarn();
    }
    recolor({ params: { id }, target }) {
      this.studio.setYarnColor(id, target.value);
    }
    remove({ params: { id } }) {
      this.studio.removeYarn(id);
    }
  };

  // js/models/cloth.js
  var Cloth = class _Cloth {
    picks = [];
    redoStack = [];
    constructor(loom) {
      this.loom = loom;
    }
    get length() {
      return this.picks.length;
    }
    get last() {
      return this.picks[this.picks.length - 1];
    }
    // The shed the next pick would use. `same` repeats the last shed, which makes a float.
    nextShed({ same = false } = {}) {
      const last = this.last;
      if (!last) return this.loom.startShed;
      return same ? last.shed : 1 - last.shed;
    }
    append(pick) {
      this.picks.push({ y: pick.y, shed: pick.shed, ...pick.si === void 0 ? {} : { si: pick.si } });
      this.redoStack.length = 0;
    }
    // Sets the last `count` picks aside, newest first. Returns how many moved.
    undo(count = 1) {
      let moved = 0;
      while (moved < count && this.picks.length) {
        this.redoStack.push(this.picks.pop());
        moved++;
      }
      return moved;
    }
    redo(count = 1) {
      let moved = 0;
      while (moved < count && this.redoStack.length) {
        this.picks.push(this.redoStack.pop());
        moved++;
      }
      return moved;
    }
    clear() {
      return this.undo(this.picks.length);
    }
    // Called when the first shed setting changes, so the cloth keeps its look.
    flipSheds() {
      for (const p of this.picks) p.shed ^= 1;
      for (const p of this.redoStack) p.shed ^= 1;
    }
    replaceYarn(oldId, newId) {
      let changed = 0;
      for (const p of [...this.picks, ...this.redoStack]) if (p.y === oldId) {
        p.y = newId;
        changed++;
      }
      return changed;
    }
    repair(validIds, fallbackId) {
      for (const p of [...this.picks, ...this.redoStack]) if (!validIds.has(p.y)) p.y = fallbackId;
    }
    // Where the weft sequence continues after the woven picks, or 0 if none came from it.
    lastSequenceIndex() {
      for (let k = this.picks.length - 1; k >= 0; k--) if (this.picks[k].si !== void 0) return this.picks[k].si;
      return void 0;
    }
    toJSON(redoLimit = 400) {
      return { picks: this.picks, redo: this.redoStack.slice(-redoLimit) };
    }
    static fromJSON(loom, data, maxPicks) {
      const cloth = new _Cloth(loom);
      const valid = (p) => p && Number.isInteger(p.y) && (p.shed === 0 || p.shed === 1);
      cloth.picks = (data?.picks ?? []).filter(valid).slice(0, maxPicks).map((p) => ({ y: p.y, shed: p.shed, ...Number.isInteger(p.si) ? { si: p.si } : {} }));
      cloth.redoStack = (data?.redo ?? []).filter(valid).map((p) => ({ y: p.y, shed: p.shed, ...Number.isInteger(p.si) ? { si: p.si } : {} }));
      return cloth;
    }
  };

  // js/models/palette.js
  var LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  var SPARE = [
    "#c8372d",
    "#e2822b",
    "#e8c13a",
    "#4f8f4e",
    "#2f6fa8",
    "#7a4a9a",
    "#2b2b2e",
    "#efe6d3",
    "#8a5a3b",
    "#3e8e8a",
    "#d9798f",
    "#9aa5ad"
  ];
  var Palette = class _Palette {
    #next = 1;
    yarns = [];
    constructor(colors = []) {
      colors.forEach((color) => this.add(color));
    }
    get size() {
      return this.yarns.length;
    }
    get first() {
      return this.yarns[0];
    }
    has(id) {
      return this.yarns.some((y) => y.id === id);
    }
    find(id) {
      return this.yarns.find((y) => y.id === id);
    }
    colorOf(id) {
      return this.find(id)?.color ?? "#888888";
    }
    letterOf(id) {
      const i = this.yarns.findIndex((y) => y.id === id);
      if (i < 0) return "?";
      return LETTERS[i] ?? String(i + 1);
    }
    add(color = this.#spareColor()) {
      const yarn = { id: this.#next++, color };
      this.yarns.push(yarn);
      return yarn;
    }
    setColor(id, color) {
      const yarn = this.find(id);
      if (yarn && isHex(color)) yarn.color = color;
    }
    // Removes a yarn. Returns the id that should stand in for it, or null if it is the last yarn.
    remove(id) {
      if (this.yarns.length <= 1) return null;
      const index = this.yarns.findIndex((y) => y.id === id);
      if (index < 0) return null;
      this.yarns.splice(index, 1);
      return this.first.id;
    }
    #spareColor() {
      const used = new Set(this.yarns.map((y) => y.color.toLowerCase()));
      return SPARE.find((c) => !used.has(c)) ?? `#${Math.floor(Math.random() * 16777215).toString(16).padStart(6, "0")}`;
    }
    toJSON() {
      return { yarns: this.yarns.map((y) => ({ ...y })), next: this.#next };
    }
    static fromJSON(data) {
      const list = Array.isArray(data?.yarns) ? data.yarns : [];
      const palette = new _Palette();
      for (const y of list) {
        if (Number.isInteger(y?.id) && isHex(y?.color)) palette.yarns.push({ id: y.id, color: y.color });
      }
      if (!palette.size) throw new Error("palette has no valid yarns");
      palette.#next = Math.max(Number(data.next) || 0, ...palette.yarns.map((y) => y.id)) + 1;
      return palette;
    }
  };

  // js/models/sequence.js
  var LIMITS = { repeat: 99, count: 999, times: 99 };
  var Sequence = class {
    constructor({ sections = [], times = 1, mirror = false } = {}) {
      this.sections = sections.map((s) => ({
        rep: toInt(s.rep, 1, LIMITS.repeat, 1),
        stripes: (s.stripes ?? []).map((t) => ({ y: t.y, n: toInt(t.n, 1, LIMITS.count, 1) }))
      }));
      this.times = toInt(times, 1, LIMITS.times, 1);
      this.mirror = Boolean(mirror);
    }
    /* ---- editing ---- */
    addBlock(yarnId, count = 8) {
      this.sections.push({ rep: 1, stripes: [{ y: yarnId, n: count }] });
    }
    addRepeat(yarnA, yarnB) {
      this.sections.push({ rep: 4, stripes: [{ y: yarnA, n: 2 }, { y: yarnB, n: 2 }] });
    }
    removeSection(si) {
      this.sections.splice(si, 1);
    }
    duplicateSection(si) {
      if (this.sections[si]) this.sections.splice(si + 1, 0, structuredClone(this.sections[si]));
    }
    moveSection(si, delta) {
      const to = si + delta;
      if (!this.sections[si] || to < 0 || to >= this.sections.length) return false;
      [this.sections[si], this.sections[to]] = [this.sections[to], this.sections[si]];
      return true;
    }
    setRepeat(si, value) {
      const s = this.sections[si];
      if (s) s.rep = toInt(value, 1, LIMITS.repeat, s.rep);
    }
    addStripe(si, fallbackYarn, count = 4) {
      const s = this.sections[si];
      if (!s) return;
      const last = s.stripes[s.stripes.length - 1];
      s.stripes.push({ y: last ? last.y : fallbackYarn, n: count });
    }
    removeStripe(si, ti) {
      const s = this.sections[si];
      if (!s) return;
      s.stripes.splice(ti, 1);
      if (!s.stripes.length) this.removeSection(si);
    }
    setCount(si, ti, value) {
      const t = this.sections[si]?.stripes[ti];
      if (t) t.n = toInt(value, 1, LIMITS.count, t.n);
    }
    setYarn(si, ti, yarnId) {
      const t = this.sections[si]?.stripes[ti];
      if (t) t.y = yarnId;
    }
    setTimes(value) {
      this.times = toInt(value, 1, LIMITS.times, this.times);
    }
    copyFrom(other) {
      this.sections = structuredClone(other.sections);
      this.mirror = other.mirror;
    }
    // Swaps every use of one yarn for another. Returns how many stripes changed.
    replaceYarn(oldId, newId) {
      let changed = 0;
      for (const s of this.sections) for (const t of s.stripes) if (t.y === oldId) {
        t.y = newId;
        changed++;
      }
      return changed;
    }
    // Points any stripe whose yarn no longer exists at a fallback yarn.
    repair(validIds, fallbackId) {
      for (const s of this.sections) for (const t of s.stripes) if (!validIds.has(t.y)) t.y = fallbackId;
    }
    /* ---- measuring and expanding ---- */
    sectionLength(si) {
      const s = this.sections[si];
      return s ? s.rep * s.stripes.reduce((sum, t) => sum + t.n, 0) : 0;
    }
    get baseLength() {
      return this.sections.reduce((sum, _s, i) => sum + this.sectionLength(i), 0);
    }
    // Length of one pass including the mirror, before `times` is applied.
    get passLength() {
      return this.baseLength * (this.mirror ? 2 : 1);
    }
    rawLength({ useTimes = false } = {}) {
      return this.passLength * (useTimes ? this.times : 1);
    }
    // Picks `times` so the sequence is close to `targetLength` threads, never past `cap`.
    fitTo(targetLength, cap) {
      const pass = this.passLength;
      if (!pass) return this.times;
      const most = Math.max(1, Math.min(LIMITS.times, Math.floor(cap / pass)));
      this.times = clamp(Math.round(targetLength / pass), 1, most);
      return this.times;
    }
    // The flat list of yarn ids, one per thread. Stops at `cap` entries.
    expand(cap, { useTimes = false } = {}) {
      const base = [];
      outer: for (const sec of this.sections) {
        for (let r = 0; r < sec.rep; r++) {
          for (const st of sec.stripes) {
            for (let k = 0; k < st.n; k++) {
              base.push(st.y);
              if (base.length >= cap) break outer;
            }
          }
        }
      }
      let pass = this.mirror ? base.concat([...base].reverse()) : base;
      const times = useTimes ? this.times : 1;
      if (times > 1 && pass.length) {
        const all = [];
        for (let t = 0; t < times && all.length < cap; t++) {
          for (const id of pass) {
            all.push(id);
            if (all.length >= cap) break;
          }
        }
        pass = all;
      }
      return pass.length > cap ? pass.slice(0, cap) : pass;
    }
    toJSON() {
      return { sections: this.sections, times: this.times, mirror: this.mirror };
    }
  };

  // js/models/view-settings.js
  var ViewSettings = class {
    fit = true;
    // scale the cloth to the window width
    zoom = 60;
    // pixels per inch when not fitting
    texture = true;
    // draw yarn twist
    speed = 14;
    // picks per second, or INSTANT
    constructor(settings = {}) {
      this.update(settings);
    }
    update(patch) {
      if ("fit" in patch) this.fit = Boolean(patch.fit);
      if ("texture" in patch) this.texture = Boolean(patch.texture);
      if ("zoom" in patch) this.zoom = toInt(patch.zoom, 12, 260, this.zoom);
      if ("speed" in patch) this.speed = toInt(patch.speed, 1, INSTANT, this.speed);
      return this;
    }
    get instant() {
      return this.speed >= INSTANT;
    }
    toJSON() {
      const { fit, zoom, texture, speed } = this;
      return { fit, zoom, texture, speed };
    }
  };

  // js/models/design.js
  var FORMAT_VERSION = 2;
  var Design = class _Design {
    #warpThreads = null;
    #weftThreads = null;
    constructor({ palette, warp, weft, loom, cloth, view, length = 8, activeYarn } = {}) {
      this.palette = palette ?? new Palette(["#efe9dc", "#2c5b8f"]);
      this.warp = warp ?? new Sequence();
      this.weft = weft ?? new Sequence();
      this.loom = loom ?? new Loom();
      this.cloth = cloth ?? new Cloth(this.loom);
      this.view = view ?? new ViewSettings();
      this.length = toNumber(length, 0.5, 200, 8);
      this.activeYarn = activeYarn ?? this.palette.first.id;
      this.sanitize();
    }
    /* ---- derived data ---- */
    // Call after editing the warp or weft so the expanded thread lists are rebuilt.
    invalidate() {
      this.#warpThreads = null;
      this.#weftThreads = null;
    }
    get warpThreads() {
      return this.#warpThreads ??= this.warp.expand(MAX_ENDS, { useTimes: true });
    }
    get weftThreads() {
      return this.#weftThreads ??= this.weft.expand(MAX_PICKS);
    }
    get warpTruncated() {
      return this.warp.rawLength({ useTimes: true }) > MAX_ENDS;
    }
    get warpWidth() {
      return this.warpThreads.length / this.loom.epi;
    }
    get clothLength() {
      return this.cloth.length / this.loom.ppi;
    }
    get targetPicks() {
      return Math.round(this.length * this.loom.ppi);
    }
    /* ---- yarns ---- */
    // Removes a yarn and points everything that used it at the first remaining yarn.
    // Returns how many stripes and picks changed, or null if it was the last yarn.
    removeYarn(id) {
      const fallback = this.palette.remove(id);
      if (fallback === null) return null;
      const uses = this.warp.replaceYarn(id, fallback) + this.weft.replaceYarn(id, fallback) + this.cloth.replaceYarn(id, fallback);
      if (this.activeYarn === id) this.activeYarn = fallback;
      this.invalidate();
      return uses;
    }
    // Repairs references to yarns that no longer exist, so a bad save cannot break the page.
    sanitize() {
      const ids = new Set(this.palette.yarns.map((y) => y.id));
      const fallback = this.palette.first.id;
      this.warp.repair(ids, fallback);
      this.weft.repair(ids, fallback);
      this.cloth.repair(ids, fallback);
      if (!ids.has(this.activeYarn)) this.activeYarn = fallback;
      this.invalidate();
    }
    // Swaps this design's contents for another's, keeping the same Design object alive.
    replaceWith(other) {
      Object.assign(this, {
        palette: other.palette,
        warp: other.warp,
        weft: other.weft,
        loom: other.loom,
        cloth: other.cloth,
        view: other.view,
        length: other.length,
        activeYarn: other.activeYarn
      });
      this.invalidate();
    }
    /* ---- building and saving ---- */
    static fromPreset(preset) {
      const palette = new Palette(preset.yarns);
      const ids = palette.yarns.map((y) => y.id);
      const sequence = (s) => new Sequence({
        times: s.times ?? 1,
        mirror: s.mirror ?? false,
        sections: s.sections.map(([rep, stripes]) => ({ rep, stripes: stripes.map(([y, n]) => ({ y: ids[y], n })) }))
      });
      const loom = new Loom({ epi: preset.epi, ppi: preset.ppi });
      return new _Design({
        palette,
        warp: sequence(preset.warp),
        weft: sequence(preset.weft),
        loom,
        cloth: new Cloth(loom),
        length: preset.length,
        activeYarn: ids[0]
      });
    }
    toJSON() {
      return {
        v: FORMAT_VERSION,
        palette: this.palette,
        warp: this.warp,
        weft: this.weft,
        loom: this.loom,
        view: this.view,
        length: this.length,
        activeYarn: this.activeYarn,
        cloth: this.cloth
      };
    }
    static fromJSON(data) {
      if (data?.v !== FORMAT_VERSION) throw new Error("unsupported design format");
      const loom = new Loom(data.loom ?? {});
      return new _Design({
        palette: Palette.fromJSON(data.palette),
        warp: new Sequence(data.warp ?? {}),
        weft: new Sequence(data.weft ?? {}),
        loom,
        cloth: Cloth.fromJSON(loom, data.cloth, MAX_PICKS),
        view: new ViewSettings(data.view ?? {}),
        length: data.length,
        activeYarn: data.activeYarn
      });
    }
    // Reads the first published version of this app, which kept everything in one flat object.
    static fromLegacy(data) {
      const s = data?.state;
      if (data?.v !== 1 || !s) throw new Error("unsupported legacy design");
      const palette = Palette.fromJSON({ yarns: s.yarns, next: 0 });
      const loom = new Loom({
        epi: s.epi,
        ppi: s.ppi,
        warpFill: s.warpFill,
        weftFill: s.weftFill,
        firstThread: s.firstThread,
        firstShed: s.firstShed
      });
      const convert = (p) => ({ y: p.y, shed: p.s, si: p.si });
      const cloth = Cloth.fromJSON(loom, {
        picks: (data.picks ?? []).map(convert),
        redo: (data.redo ?? []).map(convert)
      }, MAX_PICKS);
      return new _Design({
        palette,
        loom,
        cloth,
        warp: new Sequence(s.warp ?? {}),
        weft: new Sequence(s.weft ?? {}),
        view: new ViewSettings({ fit: s.fit, zoom: s.zoom, texture: s.texture, speed: s.speed }),
        length: s.length,
        activeYarn: s.active
      });
    }
  };

  // js/models/design-store.js
  var DesignStore = class _DesignStore {
    constructor({ key = "rigid-heddle-sim-v2", legacyKey = "rigid-heddle-sim-v1", storage } = {}) {
      this.key = key;
      this.legacyKey = legacyKey;
      this.storage = storage ?? _DesignStore.#browserStorage();
    }
    static #browserStorage() {
      try {
        return globalThis.localStorage ?? null;
      } catch {
        return null;
      }
    }
    load() {
      if (!this.storage) return null;
      try {
        const current = this.storage.getItem(this.key);
        if (current) return Design.fromJSON(JSON.parse(current));
        const legacy = this.storage.getItem(this.legacyKey);
        if (legacy) return Design.fromLegacy(JSON.parse(legacy));
      } catch {
      }
      return null;
    }
    save(design) {
      if (!this.storage) return false;
      try {
        this.storage.setItem(this.key, JSON.stringify(design));
        return true;
      } catch {
        return false;
      }
    }
  };

  // js/models/weaver.js
  var Weaver = class extends EventTarget {
    queue = [];
    current = null;
    running = false;
    #frameId = 0;
    #lastTime = 0;
    constructor({ design, scheduler: scheduler2 }) {
      super();
      this.design = design;
      this.scheduler = scheduler2;
    }
    get cloth() {
      return this.design.cloth;
    }
    get busy() {
      return this.current !== null || this.queue.length > 0;
    }
    get pendingCount() {
      return this.cloth.length + this.queue.length + (this.current ? 1 : 0);
    }
    /* ---- queueing ---- */
    // Adds picks to the queue, up to the cloth's pick limit. Returns how many were added.
    enqueue(specs) {
      const room = MAX_PICKS - this.pendingCount;
      if (room <= 0) return 0;
      const added = specs.slice(0, room);
      this.queue.push(...added);
      return added.length;
    }
    // Queues enough picks from the weft sequence to reach the design's target length.
    // Returns { added, reason } where reason explains a zero: "empty", "reached" or "full".
    enqueueSequence() {
      const weft = this.design.weftThreads;
      if (!weft.length) return { added: 0, reason: "empty" };
      const need = this.design.targetPicks - this.pendingCount;
      if (need <= 0) return { added: 0, reason: "reached" };
      let position = this.#nextSequencePosition(weft.length);
      const specs = [];
      for (let k = 0; k < need; k++) {
        specs.push({ y: weft[position], si: position });
        position = (position + 1) % weft.length;
      }
      const added = this.enqueue(specs);
      return { added, reason: added ? null : "full" };
    }
    #nextSequencePosition(length) {
      for (let q = this.queue.length - 1; q >= 0; q--) {
        if (this.queue[q].si !== void 0) return (this.queue[q].si + 1) % length;
      }
      if (this.current?.spec.si !== void 0) return (this.current.spec.si + 1) % length;
      const last = this.cloth.lastSequenceIndex();
      return last === void 0 ? 0 : (last + 1) % length;
    }
    /* ---- control ---- */
    start() {
      if (this.running) return;
      this.running = true;
      this.#lastTime = this.scheduler.now();
      this.#frameId = this.scheduler.request(this.#frame);
      this.#notify();
    }
    pause() {
      this.#cancelFrame();
      this.running = false;
      this.#notify();
    }
    // Drops everything not yet woven, including the pick in the shuttle.
    stop() {
      this.queue = [];
      this.current = null;
      this.pause();
    }
    // Weaves everything queued right now.
    flush() {
      let guard = MAX_PICKS + 5;
      while ((this.current || this.queue.length) && guard-- > 0) {
        if (!this.current && !this.#startNext()) break;
        this.#commit();
      }
      this.#cancelFrame();
      this.running = false;
      this.#notify();
    }
    // Advances the shuttle by `dt` seconds. Called by the frame loop; tests call it directly.
    step(dt) {
      if (!this.running) return;
      const { view } = this.design;
      if (view.instant) {
        this.flush();
        return;
      }
      if (!this.current) this.#startNext();
      if (this.current) {
        this.current.progress += dt * view.speed;
        let guard = 300;
        while (this.current && this.current.progress >= 1 && guard-- > 0) {
          const carry = this.current.progress - 1;
          this.#commit();
          if (this.#startNext()) this.current.progress = carry;
        }
      }
      if (!this.current && !this.queue.length) this.running = false;
    }
    /* ---- internals ---- */
    #startNext() {
      const spec = this.queue.shift();
      if (!spec) {
        this.current = null;
        return false;
      }
      this.current = {
        spec,
        shed: this.cloth.nextShed({ same: Boolean(spec.same) }),
        progress: 0,
        direction: this.cloth.length % 2 === 0 ? 1 : -1
        // the shuttle alternates sides
      };
      return true;
    }
    #commit() {
      if (!this.current) return;
      const { spec, shed } = this.current;
      this.cloth.append({ y: spec.y, shed, si: spec.si });
      this.current = null;
    }
    #frame = (time) => {
      this.#frameId = 0;
      if (!this.running) return;
      const dt = Math.min(0.1, (time - this.#lastTime) / 1e3);
      this.#lastTime = time;
      this.step(dt);
      this.#notify();
      if (this.running) this.#frameId = this.scheduler.request(this.#frame);
    };
    #cancelFrame() {
      if (this.#frameId) this.scheduler.cancel(this.#frameId);
      this.#frameId = 0;
    }
    #notify() {
      this.dispatchEvent(new Event("change"));
    }
  };

  // js/studio.js
  var DONT_SAVE = /* @__PURE__ */ new Set(["message", "scale"]);
  var Studio = class extends EventTarget {
    repeatShed = false;
    // the next thrown pick reuses the last shed
    measuredScale = 0;
    // pixels per inch the renderer last used
    message = "";
    #saveTimer = 0;
    constructor({ store, scheduler: scheduler2 }) {
      super();
      this.store = store;
      const saved = store.load();
      this.design = saved ?? Design.fromPreset(PRESETS[0]);
      this.weaver = new Weaver({ design: this.design, scheduler: scheduler2 });
      this.weaver.addEventListener("change", () => {
        this.emit("weaver");
        this.emit("cloth");
      });
      if (!saved) this.#weaveSequenceNow();
    }
    /* ---- change notification ---- */
    emit(scope, detail = {}) {
      this.dispatchEvent(new CustomEvent("change", { detail: { ...detail, scope } }));
      if (!DONT_SAVE.has(scope)) this.#scheduleSave();
    }
    subscribe(scopes, handler) {
      const wanted = [].concat(scopes);
      const listener = (event) => {
        const { scope } = event.detail;
        if (scope === "design" || wanted.includes(scope)) handler(event.detail);
      };
      this.addEventListener("change", listener);
      return () => this.removeEventListener("change", listener);
    }
    say(message) {
      this.message = message;
      this.emit("message", { message });
    }
    /* ---- saving ---- */
    #scheduleSave() {
      clearTimeout(this.#saveTimer);
      this.#saveTimer = setTimeout(() => this.saveNow(), 500);
    }
    saveNow() {
      clearTimeout(this.#saveTimer);
      this.store.save(this.design);
    }
    /* ---- designs ---- */
    loadPreset(preset) {
      this.weaver.stop();
      this.design.replaceWith(Design.fromPreset(preset));
      this.repeatShed = false;
      this.#weaveSequenceNow();
      this.emit("design");
      this.say(`Loaded ${preset.name}.`);
    }
    #weaveSequenceNow() {
      this.weaver.enqueueSequence();
      this.weaver.flush();
    }
    /* ---- yarns ---- */
    addYarn() {
      const yarn = this.design.palette.add();
      this.emit("yarns", { structure: true });
      return yarn;
    }
    removeYarn(id) {
      const uses = this.design.removeYarn(id);
      if (uses === null) return;
      this.weaver.stop();
      this.emit("design");
      if (uses) {
        const letter = this.design.palette.letterOf(this.design.palette.first.id);
        this.say(`Removed yarn. Its ${uses} use${uses > 1 ? "s" : ""} now show yarn ${letter}.`);
      }
    }
    setYarnColor(id, color) {
      this.design.palette.setColor(id, color);
      this.emit("yarns", { structure: false });
    }
    setActiveYarn(id) {
      this.design.activeYarn = id;
      this.emit("brush");
    }
    /* ---- sequences ---- */
    // Run `edit` on the warp or weft, then announce it. Use structure: true when sections or
    // stripes were added, removed or moved, so the editor rebuilds instead of just updating numbers.
    editSequence(kind, edit, { structure = false } = {}) {
      edit(this.design[kind]);
      this.design.invalidate();
      this.emit(kind, { structure });
    }
    copyWarpToWeft() {
      this.editSequence("weft", (weft) => weft.copyFrom(this.design.warp), { structure: true });
      this.say("Weft sequence copied from the warp.");
    }
    /* ---- loom, view and length ---- */
    setLoom(patch) {
      this.design.loom.update(patch);
      this.emit("loom");
    }
    setFirstShed(value) {
      const { loom, cloth } = this.design;
      if (value === loom.firstShed) return;
      cloth.flipSheds();
      loom.update({ firstShed: value });
      this.emit("loom");
      this.emit("cloth");
    }
    setView(patch) {
      this.design.view.update(patch);
      this.emit("view");
    }
    setLength(inches) {
      this.design.length = toNumber(inches, 0.5, 200, this.design.length);
      this.emit("length");
    }
    setRepeatShed(on) {
      this.repeatShed = Boolean(on);
      this.emit("weaver");
    }
    reportScale(scale) {
      this.measuredScale = scale;
      this.emit("scale", { scale });
    }
    /* ---- weaving ---- */
    throwPicks(count) {
      const n = toInt(count, 1, 200, 1);
      const specs = Array.from({ length: n }, (_, k) => ({
        y: this.design.activeYarn,
        same: k === 0 && this.repeatShed
      }));
      this.repeatShed = false;
      if (this.weaver.enqueue(specs)) this.weaver.start();
      else this.say("The cloth is at the 4,000 pick limit.");
      this.emit("weaver");
    }
    weaveSequence() {
      const { added, reason } = this.weaver.enqueueSequence();
      if (added) {
        this.weaver.start();
        return;
      }
      if (reason === "empty") this.say("Add stripes to the weft sequence first.");
      else if (reason === "reached") this.say(`The cloth already reaches ${this.design.length} in. Raise the length to keep weaving.`);
      else this.say("The cloth is at the 4,000 pick limit.");
    }
    togglePlay() {
      if (this.weaver.running) this.weaver.pause();
      else if (this.weaver.busy) this.weaver.start();
      else this.weaveSequence();
    }
    finish() {
      this.weaver.flush();
    }
    stop() {
      this.weaver.stop();
      this.say("Stopped. Picks already woven stay in the cloth.");
    }
    undo(count = 1) {
      const wasBusy = this.weaver.busy;
      this.weaver.stop();
      const moved = this.design.cloth.undo(count);
      this.emit("cloth");
      if (moved) this.say(`Removed ${moved} pick${moved > 1 ? "s" : ""}. Redo puts them back.`);
      else if (wasBusy) this.say("Stopped weaving.");
    }
    redo(count = 1) {
      this.weaver.stop();
      this.design.cloth.redo(count);
      this.emit("cloth");
    }
    unweaveAll() {
      const count = this.design.cloth.length;
      this.undo(count);
      if (count) this.say(`Unwove ${count} picks. Redo restores them one at a time.`);
    }
    // Unweaves the `rows` newest picks (row 0 is the newest pick, nearest the heddle).
    unweaveNewest(rows) {
      this.undo(rows);
    }
    /* ---- what the next pick will do ---- */
    get nextShed() {
      return this.weaver.current?.shed ?? this.design.cloth.nextShed({ same: this.repeatShed });
    }
  };

  // js/app.js
  var scheduler = {
    request: (callback) => requestAnimationFrame(callback),
    cancel: (id) => cancelAnimationFrame(id),
    now: () => performance.now()
  };
  var application = new Application();
  application.studio = new Studio({ store: new DesignStore(), scheduler });
  application.register("chip", chip_controller_default);
  application.register("cloth", cloth_controller_default);
  application.register("export", export_controller_default);
  application.register("loom", loom_controller_default);
  application.register("picker", picker_controller_default);
  application.register("presets", presets_controller_default);
  application.register("sequence", sequence_controller_default);
  application.register("status", status_controller_default);
  application.register("view", view_controller_default);
  application.register("weaving", weaving_controller_default);
  application.register("yarns", yarns_controller_default);
  window.addEventListener("pagehide", () => application.studio.saveNow());
  application.start();
})();
