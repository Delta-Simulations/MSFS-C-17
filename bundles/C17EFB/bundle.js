(function () {
	'use strict';

	function _mergeNamespaces(n, m) {
		m.forEach(function (e) {
			e && typeof e !== 'string' && !Array.isArray(e) && Object.keys(e).forEach(function (k) {
				if (k !== 'default' && !(k in n)) {
					var d = Object.getOwnPropertyDescriptor(e, k);
					Object.defineProperty(n, k, d.get ? d : {
						enumerable: true,
						get: function () { return e[k]; }
					});
				}
			});
		});
		return Object.freeze(n);
	}

	function getDefaultExportFromCjs (x) {
		return x && x.__esModule && Object.prototype.hasOwnProperty.call(x, 'default') ? x['default'] : x;
	}

	function createCommonjsModule(fn, basedir, module) {
		return module = {
			path: basedir,
			exports: {},
			require: function (path, base) {
				return commonjsRequire(path, (base === undefined || base === null) ? module.path : base);
			}
		}, fn(module, module.exports), module.exports;
	}

	function getAugmentedNamespace(n) {
		if (n.__esModule) return n;
		var a = Object.defineProperty({}, '__esModule', {value: true});
		Object.keys(n).forEach(function (k) {
			var d = Object.getOwnPropertyDescriptor(n, k);
			Object.defineProperty(a, k, d.get ? d : {
				enumerable: true,
				get: function () {
					return n[k];
				}
			});
		});
		return a;
	}

	function commonjsRequire () {
		throw new Error('Dynamic requires are not currently supported by @rollup/plugin-commonjs');
	}

	/*
	object-assign
	(c) Sindre Sorhus
	@license MIT
	*/

	/* eslint-disable no-unused-vars */
	var getOwnPropertySymbols = Object.getOwnPropertySymbols;
	var hasOwnProperty = Object.prototype.hasOwnProperty;
	var propIsEnumerable = Object.prototype.propertyIsEnumerable;
	function toObject(val) {
	  if (val === null || val === undefined) {
	    throw new TypeError('Object.assign cannot be called with null or undefined');
	  }
	  return Object(val);
	}
	function shouldUseNative() {
	  try {
	    if (!Object.assign) {
	      return false;
	    }

	    // Detect buggy property enumeration order in older V8 versions.

	    // https://bugs.chromium.org/p/v8/issues/detail?id=4118
	    var test1 = new String('abc'); // eslint-disable-line no-new-wrappers
	    test1[5] = 'de';
	    if (Object.getOwnPropertyNames(test1)[0] === '5') {
	      return false;
	    }

	    // https://bugs.chromium.org/p/v8/issues/detail?id=3056
	    var test2 = {};
	    for (var i = 0; i < 10; i++) {
	      test2['_' + String.fromCharCode(i)] = i;
	    }
	    var order2 = Object.getOwnPropertyNames(test2).map(function (n) {
	      return test2[n];
	    });
	    if (order2.join('') !== '0123456789') {
	      return false;
	    }

	    // https://bugs.chromium.org/p/v8/issues/detail?id=3056
	    var test3 = {};
	    'abcdefghijklmnopqrst'.split('').forEach(function (letter) {
	      test3[letter] = letter;
	    });
	    if (Object.keys(Object.assign({}, test3)).join('') !== 'abcdefghijklmnopqrst') {
	      return false;
	    }
	    return true;
	  } catch (err) {
	    // We don't expect any of the above to throw, but better to be safe.
	    return false;
	  }
	}
	var objectAssign = shouldUseNative() ? Object.assign : function (target, source) {
	  var from;
	  var to = toObject(target);
	  var symbols;
	  for (var s = 1; s < arguments.length; s++) {
	    from = Object(arguments[s]);
	    for (var key in from) {
	      if (hasOwnProperty.call(from, key)) {
	        to[key] = from[key];
	      }
	    }
	    if (getOwnPropertySymbols) {
	      symbols = getOwnPropertySymbols(from);
	      for (var i = 0; i < symbols.length; i++) {
	        if (propIsEnumerable.call(from, symbols[i])) {
	          to[symbols[i]] = from[symbols[i]];
	        }
	      }
	    }
	  }
	  return to;
	};

	var react_production_min = createCommonjsModule(function (module, exports) {

	  var n = 60103,
	    p = 60106;
	  exports.Fragment = 60107;
	  exports.StrictMode = 60108;
	  exports.Profiler = 60114;
	  var q = 60109,
	    r = 60110,
	    t = 60112;
	  exports.Suspense = 60113;
	  var u = 60115,
	    v = 60116;
	  if ("function" === typeof Symbol && Symbol.for) {
	    var w = Symbol.for;
	    n = w("react.element");
	    p = w("react.portal");
	    exports.Fragment = w("react.fragment");
	    exports.StrictMode = w("react.strict_mode");
	    exports.Profiler = w("react.profiler");
	    q = w("react.provider");
	    r = w("react.context");
	    t = w("react.forward_ref");
	    exports.Suspense = w("react.suspense");
	    u = w("react.memo");
	    v = w("react.lazy");
	  }
	  var x = "function" === typeof Symbol && Symbol.iterator;
	  function y(a) {
	    if (null === a || "object" !== typeof a) return null;
	    a = x && a[x] || a["@@iterator"];
	    return "function" === typeof a ? a : null;
	  }
	  function z(a) {
	    for (var b = "https://reactjs.org/docs/error-decoder.html?invariant=" + a, c = 1; c < arguments.length; c++) b += "&args[]=" + encodeURIComponent(arguments[c]);
	    return "Minified React error #" + a + "; visit " + b + " for the full message or use the non-minified dev environment for full errors and additional helpful warnings.";
	  }
	  var A = {
	      isMounted: function () {
	        return !1;
	      },
	      enqueueForceUpdate: function () {},
	      enqueueReplaceState: function () {},
	      enqueueSetState: function () {}
	    },
	    B = {};
	  function C(a, b, c) {
	    this.props = a;
	    this.context = b;
	    this.refs = B;
	    this.updater = c || A;
	  }
	  C.prototype.isReactComponent = {};
	  C.prototype.setState = function (a, b) {
	    if ("object" !== typeof a && "function" !== typeof a && null != a) throw Error(z(85));
	    this.updater.enqueueSetState(this, a, b, "setState");
	  };
	  C.prototype.forceUpdate = function (a) {
	    this.updater.enqueueForceUpdate(this, a, "forceUpdate");
	  };
	  function D() {}
	  D.prototype = C.prototype;
	  function E(a, b, c) {
	    this.props = a;
	    this.context = b;
	    this.refs = B;
	    this.updater = c || A;
	  }
	  var F = E.prototype = new D();
	  F.constructor = E;
	  objectAssign(F, C.prototype);
	  F.isPureReactComponent = !0;
	  var G = {
	      current: null
	    },
	    H = Object.prototype.hasOwnProperty,
	    I = {
	      key: !0,
	      ref: !0,
	      __self: !0,
	      __source: !0
	    };
	  function J(a, b, c) {
	    var e,
	      d = {},
	      k = null,
	      h = null;
	    if (null != b) for (e in void 0 !== b.ref && (h = b.ref), void 0 !== b.key && (k = "" + b.key), b) H.call(b, e) && !I.hasOwnProperty(e) && (d[e] = b[e]);
	    var g = arguments.length - 2;
	    if (1 === g) d.children = c;else if (1 < g) {
	      for (var f = Array(g), m = 0; m < g; m++) f[m] = arguments[m + 2];
	      d.children = f;
	    }
	    if (a && a.defaultProps) for (e in g = a.defaultProps, g) void 0 === d[e] && (d[e] = g[e]);
	    return {
	      $$typeof: n,
	      type: a,
	      key: k,
	      ref: h,
	      props: d,
	      _owner: G.current
	    };
	  }
	  function K(a, b) {
	    return {
	      $$typeof: n,
	      type: a.type,
	      key: b,
	      ref: a.ref,
	      props: a.props,
	      _owner: a._owner
	    };
	  }
	  function L(a) {
	    return "object" === typeof a && null !== a && a.$$typeof === n;
	  }
	  function escape(a) {
	    var b = {
	      "=": "=0",
	      ":": "=2"
	    };
	    return "$" + a.replace(/[=:]/g, function (a) {
	      return b[a];
	    });
	  }
	  var M = /\/+/g;
	  function N(a, b) {
	    return "object" === typeof a && null !== a && null != a.key ? escape("" + a.key) : b.toString(36);
	  }
	  function O(a, b, c, e, d) {
	    var k = typeof a;
	    if ("undefined" === k || "boolean" === k) a = null;
	    var h = !1;
	    if (null === a) h = !0;else switch (k) {
	      case "string":
	      case "number":
	        h = !0;
	        break;
	      case "object":
	        switch (a.$$typeof) {
	          case n:
	          case p:
	            h = !0;
	        }
	    }
	    if (h) return h = a, d = d(h), a = "" === e ? "." + N(h, 0) : e, Array.isArray(d) ? (c = "", null != a && (c = a.replace(M, "$&/") + "/"), O(d, b, c, "", function (a) {
	      return a;
	    })) : null != d && (L(d) && (d = K(d, c + (!d.key || h && h.key === d.key ? "" : ("" + d.key).replace(M, "$&/") + "/") + a)), b.push(d)), 1;
	    h = 0;
	    e = "" === e ? "." : e + ":";
	    if (Array.isArray(a)) for (var g = 0; g < a.length; g++) {
	      k = a[g];
	      var f = e + N(k, g);
	      h += O(k, b, c, f, d);
	    } else if (f = y(a), "function" === typeof f) for (a = f.call(a), g = 0; !(k = a.next()).done;) k = k.value, f = e + N(k, g++), h += O(k, b, c, f, d);else if ("object" === k) throw b = "" + a, Error(z(31, "[object Object]" === b ? "object with keys {" + Object.keys(a).join(", ") + "}" : b));
	    return h;
	  }
	  function P(a, b, c) {
	    if (null == a) return a;
	    var e = [],
	      d = 0;
	    O(a, e, "", "", function (a) {
	      return b.call(c, a, d++);
	    });
	    return e;
	  }
	  function Q(a) {
	    if (-1 === a._status) {
	      var b = a._result;
	      b = b();
	      a._status = 0;
	      a._result = b;
	      b.then(function (b) {
	        0 === a._status && (b = b.default, a._status = 1, a._result = b);
	      }, function (b) {
	        0 === a._status && (a._status = 2, a._result = b);
	      });
	    }
	    if (1 === a._status) return a._result;
	    throw a._result;
	  }
	  var R = {
	    current: null
	  };
	  function S() {
	    var a = R.current;
	    if (null === a) throw Error(z(321));
	    return a;
	  }
	  var T = {
	    ReactCurrentDispatcher: R,
	    ReactCurrentBatchConfig: {
	      transition: 0
	    },
	    ReactCurrentOwner: G,
	    IsSomeRendererActing: {
	      current: !1
	    },
	    assign: objectAssign
	  };
	  exports.Children = {
	    map: P,
	    forEach: function (a, b, c) {
	      P(a, function () {
	        b.apply(this, arguments);
	      }, c);
	    },
	    count: function (a) {
	      var b = 0;
	      P(a, function () {
	        b++;
	      });
	      return b;
	    },
	    toArray: function (a) {
	      return P(a, function (a) {
	        return a;
	      }) || [];
	    },
	    only: function (a) {
	      if (!L(a)) throw Error(z(143));
	      return a;
	    }
	  };
	  exports.Component = C;
	  exports.PureComponent = E;
	  exports.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED = T;
	  exports.cloneElement = function (a, b, c) {
	    if (null === a || void 0 === a) throw Error(z(267, a));
	    var e = objectAssign({}, a.props),
	      d = a.key,
	      k = a.ref,
	      h = a._owner;
	    if (null != b) {
	      void 0 !== b.ref && (k = b.ref, h = G.current);
	      void 0 !== b.key && (d = "" + b.key);
	      if (a.type && a.type.defaultProps) var g = a.type.defaultProps;
	      for (f in b) H.call(b, f) && !I.hasOwnProperty(f) && (e[f] = void 0 === b[f] && void 0 !== g ? g[f] : b[f]);
	    }
	    var f = arguments.length - 2;
	    if (1 === f) e.children = c;else if (1 < f) {
	      g = Array(f);
	      for (var m = 0; m < f; m++) g[m] = arguments[m + 2];
	      e.children = g;
	    }
	    return {
	      $$typeof: n,
	      type: a.type,
	      key: d,
	      ref: k,
	      props: e,
	      _owner: h
	    };
	  };
	  exports.createContext = function (a, b) {
	    void 0 === b && (b = null);
	    a = {
	      $$typeof: r,
	      _calculateChangedBits: b,
	      _currentValue: a,
	      _currentValue2: a,
	      _threadCount: 0,
	      Provider: null,
	      Consumer: null
	    };
	    a.Provider = {
	      $$typeof: q,
	      _context: a
	    };
	    return a.Consumer = a;
	  };
	  exports.createElement = J;
	  exports.createFactory = function (a) {
	    var b = J.bind(null, a);
	    b.type = a;
	    return b;
	  };
	  exports.createRef = function () {
	    return {
	      current: null
	    };
	  };
	  exports.forwardRef = function (a) {
	    return {
	      $$typeof: t,
	      render: a
	    };
	  };
	  exports.isValidElement = L;
	  exports.lazy = function (a) {
	    return {
	      $$typeof: v,
	      _payload: {
	        _status: -1,
	        _result: a
	      },
	      _init: Q
	    };
	  };
	  exports.memo = function (a, b) {
	    return {
	      $$typeof: u,
	      type: a,
	      compare: void 0 === b ? null : b
	    };
	  };
	  exports.useCallback = function (a, b) {
	    return S().useCallback(a, b);
	  };
	  exports.useContext = function (a, b) {
	    return S().useContext(a, b);
	  };
	  exports.useDebugValue = function () {};
	  exports.useEffect = function (a, b) {
	    return S().useEffect(a, b);
	  };
	  exports.useImperativeHandle = function (a, b, c) {
	    return S().useImperativeHandle(a, b, c);
	  };
	  exports.useLayoutEffect = function (a, b) {
	    return S().useLayoutEffect(a, b);
	  };
	  exports.useMemo = function (a, b) {
	    return S().useMemo(a, b);
	  };
	  exports.useReducer = function (a, b, c) {
	    return S().useReducer(a, b, c);
	  };
	  exports.useRef = function (a) {
	    return S().useRef(a);
	  };
	  exports.useState = function (a) {
	    return S().useState(a);
	  };
	  exports.version = "17.0.2";
	});

	createCommonjsModule(function (module, exports) {
	});

	var react = createCommonjsModule(function (module) {

	  {
	    module.exports = react_production_min;
	  }
	});

	var React = /*#__PURE__*/_mergeNamespaces({
		__proto__: null,
		'default': react
	}, [react]);

	var scheduler_production_min = createCommonjsModule(function (module, exports) {

	  var f, g, h, k;
	  if ("object" === typeof performance && "function" === typeof performance.now) {
	    var l = performance;
	    exports.unstable_now = function () {
	      return l.now();
	    };
	  } else {
	    var p = Date,
	      q = p.now();
	    exports.unstable_now = function () {
	      return p.now() - q;
	    };
	  }
	  if ("undefined" === typeof window || "function" !== typeof MessageChannel) {
	    var t = null,
	      u = null,
	      w = function () {
	        if (null !== t) try {
	          var a = exports.unstable_now();
	          t(!0, a);
	          t = null;
	        } catch (b) {
	          throw setTimeout(w, 0), b;
	        }
	      };
	    f = function (a) {
	      null !== t ? setTimeout(f, 0, a) : (t = a, setTimeout(w, 0));
	    };
	    g = function (a, b) {
	      u = setTimeout(a, b);
	    };
	    h = function () {
	      clearTimeout(u);
	    };
	    exports.unstable_shouldYield = function () {
	      return !1;
	    };
	    k = exports.unstable_forceFrameRate = function () {};
	  } else {
	    var x = window.setTimeout,
	      y = window.clearTimeout;
	    if ("undefined" !== typeof console) {
	      var z = window.cancelAnimationFrame;
	      "function" !== typeof window.requestAnimationFrame && console.error("This browser doesn't support requestAnimationFrame. Make sure that you load a polyfill in older browsers. https://reactjs.org/link/react-polyfills");
	      "function" !== typeof z && console.error("This browser doesn't support cancelAnimationFrame. Make sure that you load a polyfill in older browsers. https://reactjs.org/link/react-polyfills");
	    }
	    var A = !1,
	      B = null,
	      C = -1,
	      D = 5,
	      E = 0;
	    exports.unstable_shouldYield = function () {
	      return exports.unstable_now() >= E;
	    };
	    k = function () {};
	    exports.unstable_forceFrameRate = function (a) {
	      0 > a || 125 < a ? console.error("forceFrameRate takes a positive int between 0 and 125, forcing frame rates higher than 125 fps is not supported") : D = 0 < a ? Math.floor(1E3 / a) : 5;
	    };
	    var F = new MessageChannel(),
	      G = F.port2;
	    F.port1.onmessage = function () {
	      if (null !== B) {
	        var a = exports.unstable_now();
	        E = a + D;
	        try {
	          B(!0, a) ? G.postMessage(null) : (A = !1, B = null);
	        } catch (b) {
	          throw G.postMessage(null), b;
	        }
	      } else A = !1;
	    };
	    f = function (a) {
	      B = a;
	      A || (A = !0, G.postMessage(null));
	    };
	    g = function (a, b) {
	      C = x(function () {
	        a(exports.unstable_now());
	      }, b);
	    };
	    h = function () {
	      y(C);
	      C = -1;
	    };
	  }
	  function H(a, b) {
	    var c = a.length;
	    a.push(b);
	    a: for (;;) {
	      var d = c - 1 >>> 1,
	        e = a[d];
	      if (void 0 !== e && 0 < I(e, b)) a[d] = b, a[c] = e, c = d;else break a;
	    }
	  }
	  function J(a) {
	    a = a[0];
	    return void 0 === a ? null : a;
	  }
	  function K(a) {
	    var b = a[0];
	    if (void 0 !== b) {
	      var c = a.pop();
	      if (c !== b) {
	        a[0] = c;
	        a: for (var d = 0, e = a.length; d < e;) {
	          var m = 2 * (d + 1) - 1,
	            n = a[m],
	            v = m + 1,
	            r = a[v];
	          if (void 0 !== n && 0 > I(n, c)) void 0 !== r && 0 > I(r, n) ? (a[d] = r, a[v] = c, d = v) : (a[d] = n, a[m] = c, d = m);else if (void 0 !== r && 0 > I(r, c)) a[d] = r, a[v] = c, d = v;else break a;
	        }
	      }
	      return b;
	    }
	    return null;
	  }
	  function I(a, b) {
	    var c = a.sortIndex - b.sortIndex;
	    return 0 !== c ? c : a.id - b.id;
	  }
	  var L = [],
	    M = [],
	    N = 1,
	    O = null,
	    P = 3,
	    Q = !1,
	    R = !1,
	    S = !1;
	  function T(a) {
	    for (var b = J(M); null !== b;) {
	      if (null === b.callback) K(M);else if (b.startTime <= a) K(M), b.sortIndex = b.expirationTime, H(L, b);else break;
	      b = J(M);
	    }
	  }
	  function U(a) {
	    S = !1;
	    T(a);
	    if (!R) if (null !== J(L)) R = !0, f(V);else {
	      var b = J(M);
	      null !== b && g(U, b.startTime - a);
	    }
	  }
	  function V(a, b) {
	    R = !1;
	    S && (S = !1, h());
	    Q = !0;
	    var c = P;
	    try {
	      T(b);
	      for (O = J(L); null !== O && (!(O.expirationTime > b) || a && !exports.unstable_shouldYield());) {
	        var d = O.callback;
	        if ("function" === typeof d) {
	          O.callback = null;
	          P = O.priorityLevel;
	          var e = d(O.expirationTime <= b);
	          b = exports.unstable_now();
	          "function" === typeof e ? O.callback = e : O === J(L) && K(L);
	          T(b);
	        } else K(L);
	        O = J(L);
	      }
	      if (null !== O) var m = !0;else {
	        var n = J(M);
	        null !== n && g(U, n.startTime - b);
	        m = !1;
	      }
	      return m;
	    } finally {
	      O = null, P = c, Q = !1;
	    }
	  }
	  var W = k;
	  exports.unstable_IdlePriority = 5;
	  exports.unstable_ImmediatePriority = 1;
	  exports.unstable_LowPriority = 4;
	  exports.unstable_NormalPriority = 3;
	  exports.unstable_Profiling = null;
	  exports.unstable_UserBlockingPriority = 2;
	  exports.unstable_cancelCallback = function (a) {
	    a.callback = null;
	  };
	  exports.unstable_continueExecution = function () {
	    R || Q || (R = !0, f(V));
	  };
	  exports.unstable_getCurrentPriorityLevel = function () {
	    return P;
	  };
	  exports.unstable_getFirstCallbackNode = function () {
	    return J(L);
	  };
	  exports.unstable_next = function (a) {
	    switch (P) {
	      case 1:
	      case 2:
	      case 3:
	        var b = 3;
	        break;
	      default:
	        b = P;
	    }
	    var c = P;
	    P = b;
	    try {
	      return a();
	    } finally {
	      P = c;
	    }
	  };
	  exports.unstable_pauseExecution = function () {};
	  exports.unstable_requestPaint = W;
	  exports.unstable_runWithPriority = function (a, b) {
	    switch (a) {
	      case 1:
	      case 2:
	      case 3:
	      case 4:
	      case 5:
	        break;
	      default:
	        a = 3;
	    }
	    var c = P;
	    P = a;
	    try {
	      return b();
	    } finally {
	      P = c;
	    }
	  };
	  exports.unstable_scheduleCallback = function (a, b, c) {
	    var d = exports.unstable_now();
	    "object" === typeof c && null !== c ? (c = c.delay, c = "number" === typeof c && 0 < c ? d + c : d) : c = d;
	    switch (a) {
	      case 1:
	        var e = -1;
	        break;
	      case 2:
	        e = 250;
	        break;
	      case 5:
	        e = 1073741823;
	        break;
	      case 4:
	        e = 1E4;
	        break;
	      default:
	        e = 5E3;
	    }
	    e = c + e;
	    a = {
	      id: N++,
	      callback: b,
	      priorityLevel: a,
	      startTime: c,
	      expirationTime: e,
	      sortIndex: -1
	    };
	    c > d ? (a.sortIndex = c, H(M, a), null === J(L) && a === J(M) && (S ? h() : S = !0, g(U, c - d))) : (a.sortIndex = e, H(L, a), R || Q || (R = !0, f(V)));
	    return a;
	  };
	  exports.unstable_wrapCallback = function (a) {
	    var b = P;
	    return function () {
	      var c = P;
	      P = b;
	      try {
	        return a.apply(this, arguments);
	      } finally {
	        P = c;
	      }
	    };
	  };
	});

	createCommonjsModule(function (module, exports) {
	});

	var scheduler = createCommonjsModule(function (module) {

	  {
	    module.exports = scheduler_production_min;
	  }
	});

	function y$2(a) {
	  for (var b = "https://reactjs.org/docs/error-decoder.html?invariant=" + a, c = 1; c < arguments.length; c++) b += "&args[]=" + encodeURIComponent(arguments[c]);
	  return "Minified React error #" + a + "; visit " + b + " for the full message or use the non-minified dev environment for full errors and additional helpful warnings.";
	}
	if (!react) throw Error(y$2(227));
	var ba = new Set(),
	  ca = {};
	function da(a, b) {
	  ea(a, b);
	  ea(a + "Capture", b);
	}
	function ea(a, b) {
	  ca[a] = b;
	  for (a = 0; a < b.length; a++) ba.add(b[a]);
	}
	var fa = !("undefined" === typeof window || "undefined" === typeof window.document || "undefined" === typeof window.document.createElement),
	  ha = /^[:A-Z_a-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u02FF\u0370-\u037D\u037F-\u1FFF\u200C-\u200D\u2070-\u218F\u2C00-\u2FEF\u3001-\uD7FF\uF900-\uFDCF\uFDF0-\uFFFD][:A-Z_a-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u02FF\u0370-\u037D\u037F-\u1FFF\u200C-\u200D\u2070-\u218F\u2C00-\u2FEF\u3001-\uD7FF\uF900-\uFDCF\uFDF0-\uFFFD\-.0-9\u00B7\u0300-\u036F\u203F-\u2040]*$/,
	  ia = Object.prototype.hasOwnProperty,
	  ja = {},
	  ka = {};
	function la(a) {
	  if (ia.call(ka, a)) return !0;
	  if (ia.call(ja, a)) return !1;
	  if (ha.test(a)) return ka[a] = !0;
	  ja[a] = !0;
	  return !1;
	}
	function ma(a, b, c, d) {
	  if (null !== c && 0 === c.type) return !1;
	  switch (typeof b) {
	    case "function":
	    case "symbol":
	      return !0;
	    case "boolean":
	      if (d) return !1;
	      if (null !== c) return !c.acceptsBooleans;
	      a = a.toLowerCase().slice(0, 5);
	      return "data-" !== a && "aria-" !== a;
	    default:
	      return !1;
	  }
	}
	function na(a, b, c, d) {
	  if (null === b || "undefined" === typeof b || ma(a, b, c, d)) return !0;
	  if (d) return !1;
	  if (null !== c) switch (c.type) {
	    case 3:
	      return !b;
	    case 4:
	      return !1 === b;
	    case 5:
	      return isNaN(b);
	    case 6:
	      return isNaN(b) || 1 > b;
	  }
	  return !1;
	}
	function B$1(a, b, c, d, e, f, g) {
	  this.acceptsBooleans = 2 === b || 3 === b || 4 === b;
	  this.attributeName = d;
	  this.attributeNamespace = e;
	  this.mustUseProperty = c;
	  this.propertyName = a;
	  this.type = b;
	  this.sanitizeURL = f;
	  this.removeEmptyString = g;
	}
	var D$1 = {};
	"children dangerouslySetInnerHTML defaultValue defaultChecked innerHTML suppressContentEditableWarning suppressHydrationWarning style".split(" ").forEach(function (a) {
	  D$1[a] = new B$1(a, 0, !1, a, null, !1, !1);
	});
	[["acceptCharset", "accept-charset"], ["className", "class"], ["htmlFor", "for"], ["httpEquiv", "http-equiv"]].forEach(function (a) {
	  var b = a[0];
	  D$1[b] = new B$1(b, 1, !1, a[1], null, !1, !1);
	});
	["contentEditable", "draggable", "spellCheck", "value"].forEach(function (a) {
	  D$1[a] = new B$1(a, 2, !1, a.toLowerCase(), null, !1, !1);
	});
	["autoReverse", "externalResourcesRequired", "focusable", "preserveAlpha"].forEach(function (a) {
	  D$1[a] = new B$1(a, 2, !1, a, null, !1, !1);
	});
	"allowFullScreen async autoFocus autoPlay controls default defer disabled disablePictureInPicture disableRemotePlayback formNoValidate hidden loop noModule noValidate open playsInline readOnly required reversed scoped seamless itemScope".split(" ").forEach(function (a) {
	  D$1[a] = new B$1(a, 3, !1, a.toLowerCase(), null, !1, !1);
	});
	["checked", "multiple", "muted", "selected"].forEach(function (a) {
	  D$1[a] = new B$1(a, 3, !0, a, null, !1, !1);
	});
	["capture", "download"].forEach(function (a) {
	  D$1[a] = new B$1(a, 4, !1, a, null, !1, !1);
	});
	["cols", "rows", "size", "span"].forEach(function (a) {
	  D$1[a] = new B$1(a, 6, !1, a, null, !1, !1);
	});
	["rowSpan", "start"].forEach(function (a) {
	  D$1[a] = new B$1(a, 5, !1, a.toLowerCase(), null, !1, !1);
	});
	var oa = /[\-:]([a-z])/g;
	function pa(a) {
	  return a[1].toUpperCase();
	}
	"accent-height alignment-baseline arabic-form baseline-shift cap-height clip-path clip-rule color-interpolation color-interpolation-filters color-profile color-rendering dominant-baseline enable-background fill-opacity fill-rule flood-color flood-opacity font-family font-size font-size-adjust font-stretch font-style font-variant font-weight glyph-name glyph-orientation-horizontal glyph-orientation-vertical horiz-adv-x horiz-origin-x image-rendering letter-spacing lighting-color marker-end marker-mid marker-start overline-position overline-thickness paint-order panose-1 pointer-events rendering-intent shape-rendering stop-color stop-opacity strikethrough-position strikethrough-thickness stroke-dasharray stroke-dashoffset stroke-linecap stroke-linejoin stroke-miterlimit stroke-opacity stroke-width text-anchor text-decoration text-rendering underline-position underline-thickness unicode-bidi unicode-range units-per-em v-alphabetic v-hanging v-ideographic v-mathematical vector-effect vert-adv-y vert-origin-x vert-origin-y word-spacing writing-mode xmlns:xlink x-height".split(" ").forEach(function (a) {
	  var b = a.replace(oa, pa);
	  D$1[b] = new B$1(b, 1, !1, a, null, !1, !1);
	});
	"xlink:actuate xlink:arcrole xlink:role xlink:show xlink:title xlink:type".split(" ").forEach(function (a) {
	  var b = a.replace(oa, pa);
	  D$1[b] = new B$1(b, 1, !1, a, "http://www.w3.org/1999/xlink", !1, !1);
	});
	["xml:base", "xml:lang", "xml:space"].forEach(function (a) {
	  var b = a.replace(oa, pa);
	  D$1[b] = new B$1(b, 1, !1, a, "http://www.w3.org/XML/1998/namespace", !1, !1);
	});
	["tabIndex", "crossOrigin"].forEach(function (a) {
	  D$1[a] = new B$1(a, 1, !1, a.toLowerCase(), null, !1, !1);
	});
	D$1.xlinkHref = new B$1("xlinkHref", 1, !1, "xlink:href", "http://www.w3.org/1999/xlink", !0, !1);
	["src", "href", "action", "formAction"].forEach(function (a) {
	  D$1[a] = new B$1(a, 1, !1, a.toLowerCase(), null, !0, !0);
	});
	function qa(a, b, c, d) {
	  var e = D$1.hasOwnProperty(b) ? D$1[b] : null;
	  var f = null !== e ? 0 === e.type : d ? !1 : !(2 < b.length) || "o" !== b[0] && "O" !== b[0] || "n" !== b[1] && "N" !== b[1] ? !1 : !0;
	  f || (na(b, c, e, d) && (c = null), d || null === e ? la(b) && (null === c ? a.removeAttribute(b) : a.setAttribute(b, "" + c)) : e.mustUseProperty ? a[e.propertyName] = null === c ? 3 === e.type ? !1 : "" : c : (b = e.attributeName, d = e.attributeNamespace, null === c ? a.removeAttribute(b) : (e = e.type, c = 3 === e || 4 === e && !0 === c ? "" : "" + c, d ? a.setAttributeNS(d, b, c) : a.setAttribute(b, c))));
	}
	var ra = react.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED,
	  sa = 60103,
	  ta = 60106,
	  ua = 60107,
	  wa = 60108,
	  xa = 60114,
	  ya = 60109,
	  za = 60110,
	  Aa = 60112,
	  Ba = 60113,
	  Ca = 60120,
	  Da = 60115,
	  Ea = 60116,
	  Fa = 60121,
	  Ga = 60128,
	  Ha = 60129,
	  Ia = 60130,
	  Ja = 60131;
	if ("function" === typeof Symbol && Symbol.for) {
	  var E$1 = Symbol.for;
	  sa = E$1("react.element");
	  ta = E$1("react.portal");
	  ua = E$1("react.fragment");
	  wa = E$1("react.strict_mode");
	  xa = E$1("react.profiler");
	  ya = E$1("react.provider");
	  za = E$1("react.context");
	  Aa = E$1("react.forward_ref");
	  Ba = E$1("react.suspense");
	  Ca = E$1("react.suspense_list");
	  Da = E$1("react.memo");
	  Ea = E$1("react.lazy");
	  Fa = E$1("react.block");
	  E$1("react.scope");
	  Ga = E$1("react.opaque.id");
	  Ha = E$1("react.debug_trace_mode");
	  Ia = E$1("react.offscreen");
	  Ja = E$1("react.legacy_hidden");
	}
	var Ka = "function" === typeof Symbol && Symbol.iterator;
	function La(a) {
	  if (null === a || "object" !== typeof a) return null;
	  a = Ka && a[Ka] || a["@@iterator"];
	  return "function" === typeof a ? a : null;
	}
	var Ma;
	function Na(a) {
	  if (void 0 === Ma) try {
	    throw Error();
	  } catch (c) {
	    var b = c.stack.trim().match(/\n( *(at )?)/);
	    Ma = b && b[1] || "";
	  }
	  return "\n" + Ma + a;
	}
	var Oa = !1;
	function Pa(a, b) {
	  if (!a || Oa) return "";
	  Oa = !0;
	  var c = Error.prepareStackTrace;
	  Error.prepareStackTrace = void 0;
	  try {
	    if (b) {
	      if (b = function () {
	        throw Error();
	      }, Object.defineProperty(b.prototype, "props", {
	        set: function () {
	          throw Error();
	        }
	      }), "object" === typeof Reflect && Reflect.construct) {
	        try {
	          Reflect.construct(b, []);
	        } catch (k) {
	          var d = k;
	        }
	        Reflect.construct(a, [], b);
	      } else {
	        try {
	          b.call();
	        } catch (k) {
	          d = k;
	        }
	        a.call(b.prototype);
	      }
	    } else {
	      try {
	        throw Error();
	      } catch (k) {
	        d = k;
	      }
	      a();
	    }
	  } catch (k) {
	    if (k && d && "string" === typeof k.stack) {
	      for (var e = k.stack.split("\n"), f = d.stack.split("\n"), g = e.length - 1, h = f.length - 1; 1 <= g && 0 <= h && e[g] !== f[h];) h--;
	      for (; 1 <= g && 0 <= h; g--, h--) if (e[g] !== f[h]) {
	        if (1 !== g || 1 !== h) {
	          do if (g--, h--, 0 > h || e[g] !== f[h]) return "\n" + e[g].replace(" at new ", " at "); while (1 <= g && 0 <= h);
	        }
	        break;
	      }
	    }
	  } finally {
	    Oa = !1, Error.prepareStackTrace = c;
	  }
	  return (a = a ? a.displayName || a.name : "") ? Na(a) : "";
	}
	function Qa(a) {
	  switch (a.tag) {
	    case 5:
	      return Na(a.type);
	    case 16:
	      return Na("Lazy");
	    case 13:
	      return Na("Suspense");
	    case 19:
	      return Na("SuspenseList");
	    case 0:
	    case 2:
	    case 15:
	      return a = Pa(a.type, !1), a;
	    case 11:
	      return a = Pa(a.type.render, !1), a;
	    case 22:
	      return a = Pa(a.type._render, !1), a;
	    case 1:
	      return a = Pa(a.type, !0), a;
	    default:
	      return "";
	  }
	}
	function Ra(a) {
	  if (null == a) return null;
	  if ("function" === typeof a) return a.displayName || a.name || null;
	  if ("string" === typeof a) return a;
	  switch (a) {
	    case ua:
	      return "Fragment";
	    case ta:
	      return "Portal";
	    case xa:
	      return "Profiler";
	    case wa:
	      return "StrictMode";
	    case Ba:
	      return "Suspense";
	    case Ca:
	      return "SuspenseList";
	  }
	  if ("object" === typeof a) switch (a.$$typeof) {
	    case za:
	      return (a.displayName || "Context") + ".Consumer";
	    case ya:
	      return (a._context.displayName || "Context") + ".Provider";
	    case Aa:
	      var b = a.render;
	      b = b.displayName || b.name || "";
	      return a.displayName || ("" !== b ? "ForwardRef(" + b + ")" : "ForwardRef");
	    case Da:
	      return Ra(a.type);
	    case Fa:
	      return Ra(a._render);
	    case Ea:
	      b = a._payload;
	      a = a._init;
	      try {
	        return Ra(a(b));
	      } catch (c) {}
	  }
	  return null;
	}
	function Sa(a) {
	  switch (typeof a) {
	    case "boolean":
	    case "number":
	    case "object":
	    case "string":
	    case "undefined":
	      return a;
	    default:
	      return "";
	  }
	}
	function Ta(a) {
	  var b = a.type;
	  return (a = a.nodeName) && "input" === a.toLowerCase() && ("checkbox" === b || "radio" === b);
	}
	function Ua(a) {
	  var b = Ta(a) ? "checked" : "value",
	    c = Object.getOwnPropertyDescriptor(a.constructor.prototype, b),
	    d = "" + a[b];
	  if (!a.hasOwnProperty(b) && "undefined" !== typeof c && "function" === typeof c.get && "function" === typeof c.set) {
	    var e = c.get,
	      f = c.set;
	    Object.defineProperty(a, b, {
	      configurable: !0,
	      get: function () {
	        return e.call(this);
	      },
	      set: function (a) {
	        d = "" + a;
	        f.call(this, a);
	      }
	    });
	    Object.defineProperty(a, b, {
	      enumerable: c.enumerable
	    });
	    return {
	      getValue: function () {
	        return d;
	      },
	      setValue: function (a) {
	        d = "" + a;
	      },
	      stopTracking: function () {
	        a._valueTracker = null;
	        delete a[b];
	      }
	    };
	  }
	}
	function Va(a) {
	  a._valueTracker || (a._valueTracker = Ua(a));
	}
	function Wa(a) {
	  if (!a) return !1;
	  var b = a._valueTracker;
	  if (!b) return !0;
	  var c = b.getValue();
	  var d = "";
	  a && (d = Ta(a) ? a.checked ? "true" : "false" : a.value);
	  a = d;
	  return a !== c ? (b.setValue(a), !0) : !1;
	}
	function Xa(a) {
	  a = a || ("undefined" !== typeof document ? document : void 0);
	  if ("undefined" === typeof a) return null;
	  try {
	    return a.activeElement || a.body;
	  } catch (b) {
	    return a.body;
	  }
	}
	function Ya(a, b) {
	  var c = b.checked;
	  return objectAssign({}, b, {
	    defaultChecked: void 0,
	    defaultValue: void 0,
	    value: void 0,
	    checked: null != c ? c : a._wrapperState.initialChecked
	  });
	}
	function Za(a, b) {
	  var c = null == b.defaultValue ? "" : b.defaultValue,
	    d = null != b.checked ? b.checked : b.defaultChecked;
	  c = Sa(null != b.value ? b.value : c);
	  a._wrapperState = {
	    initialChecked: d,
	    initialValue: c,
	    controlled: "checkbox" === b.type || "radio" === b.type ? null != b.checked : null != b.value
	  };
	}
	function $a(a, b) {
	  b = b.checked;
	  null != b && qa(a, "checked", b, !1);
	}
	function ab(a, b) {
	  $a(a, b);
	  var c = Sa(b.value),
	    d = b.type;
	  if (null != c) {
	    if ("number" === d) {
	      if (0 === c && "" === a.value || a.value != c) a.value = "" + c;
	    } else a.value !== "" + c && (a.value = "" + c);
	  } else if ("submit" === d || "reset" === d) {
	    a.removeAttribute("value");
	    return;
	  }
	  b.hasOwnProperty("value") ? bb(a, b.type, c) : b.hasOwnProperty("defaultValue") && bb(a, b.type, Sa(b.defaultValue));
	  null == b.checked && null != b.defaultChecked && (a.defaultChecked = !!b.defaultChecked);
	}
	function cb(a, b, c) {
	  if (b.hasOwnProperty("value") || b.hasOwnProperty("defaultValue")) {
	    var d = b.type;
	    if (!("submit" !== d && "reset" !== d || void 0 !== b.value && null !== b.value)) return;
	    b = "" + a._wrapperState.initialValue;
	    c || b === a.value || (a.value = b);
	    a.defaultValue = b;
	  }
	  c = a.name;
	  "" !== c && (a.name = "");
	  a.defaultChecked = !!a._wrapperState.initialChecked;
	  "" !== c && (a.name = c);
	}
	function bb(a, b, c) {
	  if ("number" !== b || Xa(a.ownerDocument) !== a) null == c ? a.defaultValue = "" + a._wrapperState.initialValue : a.defaultValue !== "" + c && (a.defaultValue = "" + c);
	}
	function db(a) {
	  var b = "";
	  react.Children.forEach(a, function (a) {
	    null != a && (b += a);
	  });
	  return b;
	}
	function eb(a, b) {
	  a = objectAssign({
	    children: void 0
	  }, b);
	  if (b = db(b.children)) a.children = b;
	  return a;
	}
	function fb(a, b, c, d) {
	  a = a.options;
	  if (b) {
	    b = {};
	    for (var e = 0; e < c.length; e++) b["$" + c[e]] = !0;
	    for (c = 0; c < a.length; c++) e = b.hasOwnProperty("$" + a[c].value), a[c].selected !== e && (a[c].selected = e), e && d && (a[c].defaultSelected = !0);
	  } else {
	    c = "" + Sa(c);
	    b = null;
	    for (e = 0; e < a.length; e++) {
	      if (a[e].value === c) {
	        a[e].selected = !0;
	        d && (a[e].defaultSelected = !0);
	        return;
	      }
	      null !== b || a[e].disabled || (b = a[e]);
	    }
	    null !== b && (b.selected = !0);
	  }
	}
	function gb(a, b) {
	  if (null != b.dangerouslySetInnerHTML) throw Error(y$2(91));
	  return objectAssign({}, b, {
	    value: void 0,
	    defaultValue: void 0,
	    children: "" + a._wrapperState.initialValue
	  });
	}
	function hb(a, b) {
	  var c = b.value;
	  if (null == c) {
	    c = b.children;
	    b = b.defaultValue;
	    if (null != c) {
	      if (null != b) throw Error(y$2(92));
	      if (Array.isArray(c)) {
	        if (!(1 >= c.length)) throw Error(y$2(93));
	        c = c[0];
	      }
	      b = c;
	    }
	    null == b && (b = "");
	    c = b;
	  }
	  a._wrapperState = {
	    initialValue: Sa(c)
	  };
	}
	function ib(a, b) {
	  var c = Sa(b.value),
	    d = Sa(b.defaultValue);
	  null != c && (c = "" + c, c !== a.value && (a.value = c), null == b.defaultValue && a.defaultValue !== c && (a.defaultValue = c));
	  null != d && (a.defaultValue = "" + d);
	}
	function jb(a) {
	  var b = a.textContent;
	  b === a._wrapperState.initialValue && "" !== b && null !== b && (a.value = b);
	}
	var kb = {
	  html: "http://www.w3.org/1999/xhtml",
	  mathml: "http://www.w3.org/1998/Math/MathML",
	  svg: "http://www.w3.org/2000/svg"
	};
	function lb(a) {
	  switch (a) {
	    case "svg":
	      return "http://www.w3.org/2000/svg";
	    case "math":
	      return "http://www.w3.org/1998/Math/MathML";
	    default:
	      return "http://www.w3.org/1999/xhtml";
	  }
	}
	function mb(a, b) {
	  return null == a || "http://www.w3.org/1999/xhtml" === a ? lb(b) : "http://www.w3.org/2000/svg" === a && "foreignObject" === b ? "http://www.w3.org/1999/xhtml" : a;
	}
	var nb,
	  ob = function (a) {
	    return "undefined" !== typeof MSApp && MSApp.execUnsafeLocalFunction ? function (b, c, d, e) {
	      MSApp.execUnsafeLocalFunction(function () {
	        return a(b, c, d, e);
	      });
	    } : a;
	  }(function (a, b) {
	    if (a.namespaceURI !== kb.svg || "innerHTML" in a) a.innerHTML = b;else {
	      nb = nb || document.createElement("div");
	      nb.innerHTML = "<svg>" + b.valueOf().toString() + "</svg>";
	      for (b = nb.firstChild; a.firstChild;) a.removeChild(a.firstChild);
	      for (; b.firstChild;) a.appendChild(b.firstChild);
	    }
	  });
	function pb(a, b) {
	  if (b) {
	    var c = a.firstChild;
	    if (c && c === a.lastChild && 3 === c.nodeType) {
	      c.nodeValue = b;
	      return;
	    }
	  }
	  a.textContent = b;
	}
	var qb = {
	    animationIterationCount: !0,
	    borderImageOutset: !0,
	    borderImageSlice: !0,
	    borderImageWidth: !0,
	    boxFlex: !0,
	    boxFlexGroup: !0,
	    boxOrdinalGroup: !0,
	    columnCount: !0,
	    columns: !0,
	    flex: !0,
	    flexGrow: !0,
	    flexPositive: !0,
	    flexShrink: !0,
	    flexNegative: !0,
	    flexOrder: !0,
	    gridArea: !0,
	    gridRow: !0,
	    gridRowEnd: !0,
	    gridRowSpan: !0,
	    gridRowStart: !0,
	    gridColumn: !0,
	    gridColumnEnd: !0,
	    gridColumnSpan: !0,
	    gridColumnStart: !0,
	    fontWeight: !0,
	    lineClamp: !0,
	    lineHeight: !0,
	    opacity: !0,
	    order: !0,
	    orphans: !0,
	    tabSize: !0,
	    widows: !0,
	    zIndex: !0,
	    zoom: !0,
	    fillOpacity: !0,
	    floodOpacity: !0,
	    stopOpacity: !0,
	    strokeDasharray: !0,
	    strokeDashoffset: !0,
	    strokeMiterlimit: !0,
	    strokeOpacity: !0,
	    strokeWidth: !0
	  },
	  rb = ["Webkit", "ms", "Moz", "O"];
	Object.keys(qb).forEach(function (a) {
	  rb.forEach(function (b) {
	    b = b + a.charAt(0).toUpperCase() + a.substring(1);
	    qb[b] = qb[a];
	  });
	});
	function sb(a, b, c) {
	  return null == b || "boolean" === typeof b || "" === b ? "" : c || "number" !== typeof b || 0 === b || qb.hasOwnProperty(a) && qb[a] ? ("" + b).trim() : b + "px";
	}
	function tb(a, b) {
	  a = a.style;
	  for (var c in b) if (b.hasOwnProperty(c)) {
	    var d = 0 === c.indexOf("--"),
	      e = sb(c, b[c], d);
	    "float" === c && (c = "cssFloat");
	    d ? a.setProperty(c, e) : a[c] = e;
	  }
	}
	var ub = objectAssign({
	  menuitem: !0
	}, {
	  area: !0,
	  base: !0,
	  br: !0,
	  col: !0,
	  embed: !0,
	  hr: !0,
	  img: !0,
	  input: !0,
	  keygen: !0,
	  link: !0,
	  meta: !0,
	  param: !0,
	  source: !0,
	  track: !0,
	  wbr: !0
	});
	function vb(a, b) {
	  if (b) {
	    if (ub[a] && (null != b.children || null != b.dangerouslySetInnerHTML)) throw Error(y$2(137, a));
	    if (null != b.dangerouslySetInnerHTML) {
	      if (null != b.children) throw Error(y$2(60));
	      if (!("object" === typeof b.dangerouslySetInnerHTML && "__html" in b.dangerouslySetInnerHTML)) throw Error(y$2(61));
	    }
	    if (null != b.style && "object" !== typeof b.style) throw Error(y$2(62));
	  }
	}
	function wb(a, b) {
	  if (-1 === a.indexOf("-")) return "string" === typeof b.is;
	  switch (a) {
	    case "annotation-xml":
	    case "color-profile":
	    case "font-face":
	    case "font-face-src":
	    case "font-face-uri":
	    case "font-face-format":
	    case "font-face-name":
	    case "missing-glyph":
	      return !1;
	    default:
	      return !0;
	  }
	}
	function xb(a) {
	  a = a.target || a.srcElement || window;
	  a.correspondingUseElement && (a = a.correspondingUseElement);
	  return 3 === a.nodeType ? a.parentNode : a;
	}
	var yb = null,
	  zb = null,
	  Ab = null;
	function Bb(a) {
	  if (a = Cb(a)) {
	    if ("function" !== typeof yb) throw Error(y$2(280));
	    var b = a.stateNode;
	    b && (b = Db(b), yb(a.stateNode, a.type, b));
	  }
	}
	function Eb(a) {
	  zb ? Ab ? Ab.push(a) : Ab = [a] : zb = a;
	}
	function Fb() {
	  if (zb) {
	    var a = zb,
	      b = Ab;
	    Ab = zb = null;
	    Bb(a);
	    if (b) for (a = 0; a < b.length; a++) Bb(b[a]);
	  }
	}
	function Gb(a, b) {
	  return a(b);
	}
	function Hb(a, b, c, d, e) {
	  return a(b, c, d, e);
	}
	function Ib() {}
	var Jb = Gb,
	  Kb = !1,
	  Lb = !1;
	function Mb() {
	  if (null !== zb || null !== Ab) Ib(), Fb();
	}
	function Nb(a, b, c) {
	  if (Lb) return a(b, c);
	  Lb = !0;
	  try {
	    return Jb(a, b, c);
	  } finally {
	    Lb = !1, Mb();
	  }
	}
	function Ob(a, b) {
	  var c = a.stateNode;
	  if (null === c) return null;
	  var d = Db(c);
	  if (null === d) return null;
	  c = d[b];
	  a: switch (b) {
	    case "onClick":
	    case "onClickCapture":
	    case "onDoubleClick":
	    case "onDoubleClickCapture":
	    case "onMouseDown":
	    case "onMouseDownCapture":
	    case "onMouseMove":
	    case "onMouseMoveCapture":
	    case "onMouseUp":
	    case "onMouseUpCapture":
	    case "onMouseEnter":
	      (d = !d.disabled) || (a = a.type, d = !("button" === a || "input" === a || "select" === a || "textarea" === a));
	      a = !d;
	      break a;
	    default:
	      a = !1;
	  }
	  if (a) return null;
	  if (c && "function" !== typeof c) throw Error(y$2(231, b, typeof c));
	  return c;
	}
	var Pb = !1;
	if (fa) try {
	  var Qb = {};
	  Object.defineProperty(Qb, "passive", {
	    get: function () {
	      Pb = !0;
	    }
	  });
	  window.addEventListener("test", Qb, Qb);
	  window.removeEventListener("test", Qb, Qb);
	} catch (a) {
	  Pb = !1;
	}
	function Rb(a, b, c, d, e, f, g, h, k) {
	  var l = Array.prototype.slice.call(arguments, 3);
	  try {
	    b.apply(c, l);
	  } catch (n) {
	    this.onError(n);
	  }
	}
	var Sb = !1,
	  Tb = null,
	  Ub = !1,
	  Vb = null,
	  Wb = {
	    onError: function (a) {
	      Sb = !0;
	      Tb = a;
	    }
	  };
	function Xb(a, b, c, d, e, f, g, h, k) {
	  Sb = !1;
	  Tb = null;
	  Rb.apply(Wb, arguments);
	}
	function Yb(a, b, c, d, e, f, g, h, k) {
	  Xb.apply(this, arguments);
	  if (Sb) {
	    if (Sb) {
	      var l = Tb;
	      Sb = !1;
	      Tb = null;
	    } else throw Error(y$2(198));
	    Ub || (Ub = !0, Vb = l);
	  }
	}
	function Zb(a) {
	  var b = a,
	    c = a;
	  if (a.alternate) for (; b.return;) b = b.return;else {
	    a = b;
	    do b = a, 0 !== (b.flags & 1026) && (c = b.return), a = b.return; while (a);
	  }
	  return 3 === b.tag ? c : null;
	}
	function $b(a) {
	  if (13 === a.tag) {
	    var b = a.memoizedState;
	    null === b && (a = a.alternate, null !== a && (b = a.memoizedState));
	    if (null !== b) return b.dehydrated;
	  }
	  return null;
	}
	function ac(a) {
	  if (Zb(a) !== a) throw Error(y$2(188));
	}
	function bc(a) {
	  var b = a.alternate;
	  if (!b) {
	    b = Zb(a);
	    if (null === b) throw Error(y$2(188));
	    return b !== a ? null : a;
	  }
	  for (var c = a, d = b;;) {
	    var e = c.return;
	    if (null === e) break;
	    var f = e.alternate;
	    if (null === f) {
	      d = e.return;
	      if (null !== d) {
	        c = d;
	        continue;
	      }
	      break;
	    }
	    if (e.child === f.child) {
	      for (f = e.child; f;) {
	        if (f === c) return ac(e), a;
	        if (f === d) return ac(e), b;
	        f = f.sibling;
	      }
	      throw Error(y$2(188));
	    }
	    if (c.return !== d.return) c = e, d = f;else {
	      for (var g = !1, h = e.child; h;) {
	        if (h === c) {
	          g = !0;
	          c = e;
	          d = f;
	          break;
	        }
	        if (h === d) {
	          g = !0;
	          d = e;
	          c = f;
	          break;
	        }
	        h = h.sibling;
	      }
	      if (!g) {
	        for (h = f.child; h;) {
	          if (h === c) {
	            g = !0;
	            c = f;
	            d = e;
	            break;
	          }
	          if (h === d) {
	            g = !0;
	            d = f;
	            c = e;
	            break;
	          }
	          h = h.sibling;
	        }
	        if (!g) throw Error(y$2(189));
	      }
	    }
	    if (c.alternate !== d) throw Error(y$2(190));
	  }
	  if (3 !== c.tag) throw Error(y$2(188));
	  return c.stateNode.current === c ? a : b;
	}
	function cc(a) {
	  a = bc(a);
	  if (!a) return null;
	  for (var b = a;;) {
	    if (5 === b.tag || 6 === b.tag) return b;
	    if (b.child) b.child.return = b, b = b.child;else {
	      if (b === a) break;
	      for (; !b.sibling;) {
	        if (!b.return || b.return === a) return null;
	        b = b.return;
	      }
	      b.sibling.return = b.return;
	      b = b.sibling;
	    }
	  }
	  return null;
	}
	function dc(a, b) {
	  for (var c = a.alternate; null !== b;) {
	    if (b === a || b === c) return !0;
	    b = b.return;
	  }
	  return !1;
	}
	var ec,
	  fc,
	  gc,
	  hc,
	  ic = !1,
	  jc = [],
	  kc = null,
	  lc = null,
	  mc = null,
	  nc = new Map(),
	  oc = new Map(),
	  pc = [],
	  qc = "mousedown mouseup touchcancel touchend touchstart auxclick dblclick pointercancel pointerdown pointerup dragend dragstart drop compositionend compositionstart keydown keypress keyup input textInput copy cut paste click change contextmenu reset submit".split(" ");
	function rc(a, b, c, d, e) {
	  return {
	    blockedOn: a,
	    domEventName: b,
	    eventSystemFlags: c | 16,
	    nativeEvent: e,
	    targetContainers: [d]
	  };
	}
	function sc(a, b) {
	  switch (a) {
	    case "focusin":
	    case "focusout":
	      kc = null;
	      break;
	    case "dragenter":
	    case "dragleave":
	      lc = null;
	      break;
	    case "mouseover":
	    case "mouseout":
	      mc = null;
	      break;
	    case "pointerover":
	    case "pointerout":
	      nc.delete(b.pointerId);
	      break;
	    case "gotpointercapture":
	    case "lostpointercapture":
	      oc.delete(b.pointerId);
	  }
	}
	function tc(a, b, c, d, e, f) {
	  if (null === a || a.nativeEvent !== f) return a = rc(b, c, d, e, f), null !== b && (b = Cb(b), null !== b && fc(b)), a;
	  a.eventSystemFlags |= d;
	  b = a.targetContainers;
	  null !== e && -1 === b.indexOf(e) && b.push(e);
	  return a;
	}
	function uc(a, b, c, d, e) {
	  switch (b) {
	    case "focusin":
	      return kc = tc(kc, a, b, c, d, e), !0;
	    case "dragenter":
	      return lc = tc(lc, a, b, c, d, e), !0;
	    case "mouseover":
	      return mc = tc(mc, a, b, c, d, e), !0;
	    case "pointerover":
	      var f = e.pointerId;
	      nc.set(f, tc(nc.get(f) || null, a, b, c, d, e));
	      return !0;
	    case "gotpointercapture":
	      return f = e.pointerId, oc.set(f, tc(oc.get(f) || null, a, b, c, d, e)), !0;
	  }
	  return !1;
	}
	function vc(a) {
	  var b = wc(a.target);
	  if (null !== b) {
	    var c = Zb(b);
	    if (null !== c) if (b = c.tag, 13 === b) {
	      if (b = $b(c), null !== b) {
	        a.blockedOn = b;
	        hc(a.lanePriority, function () {
	          scheduler.unstable_runWithPriority(a.priority, function () {
	            gc(c);
	          });
	        });
	        return;
	      }
	    } else if (3 === b && c.stateNode.hydrate) {
	      a.blockedOn = 3 === c.tag ? c.stateNode.containerInfo : null;
	      return;
	    }
	  }
	  a.blockedOn = null;
	}
	function xc(a) {
	  if (null !== a.blockedOn) return !1;
	  for (var b = a.targetContainers; 0 < b.length;) {
	    var c = yc(a.domEventName, a.eventSystemFlags, b[0], a.nativeEvent);
	    if (null !== c) return b = Cb(c), null !== b && fc(b), a.blockedOn = c, !1;
	    b.shift();
	  }
	  return !0;
	}
	function zc(a, b, c) {
	  xc(a) && c.delete(b);
	}
	function Ac() {
	  for (ic = !1; 0 < jc.length;) {
	    var a = jc[0];
	    if (null !== a.blockedOn) {
	      a = Cb(a.blockedOn);
	      null !== a && ec(a);
	      break;
	    }
	    for (var b = a.targetContainers; 0 < b.length;) {
	      var c = yc(a.domEventName, a.eventSystemFlags, b[0], a.nativeEvent);
	      if (null !== c) {
	        a.blockedOn = c;
	        break;
	      }
	      b.shift();
	    }
	    null === a.blockedOn && jc.shift();
	  }
	  null !== kc && xc(kc) && (kc = null);
	  null !== lc && xc(lc) && (lc = null);
	  null !== mc && xc(mc) && (mc = null);
	  nc.forEach(zc);
	  oc.forEach(zc);
	}
	function Bc(a, b) {
	  a.blockedOn === b && (a.blockedOn = null, ic || (ic = !0, scheduler.unstable_scheduleCallback(scheduler.unstable_NormalPriority, Ac)));
	}
	function Cc(a) {
	  function b(b) {
	    return Bc(b, a);
	  }
	  if (0 < jc.length) {
	    Bc(jc[0], a);
	    for (var c = 1; c < jc.length; c++) {
	      var d = jc[c];
	      d.blockedOn === a && (d.blockedOn = null);
	    }
	  }
	  null !== kc && Bc(kc, a);
	  null !== lc && Bc(lc, a);
	  null !== mc && Bc(mc, a);
	  nc.forEach(b);
	  oc.forEach(b);
	  for (c = 0; c < pc.length; c++) d = pc[c], d.blockedOn === a && (d.blockedOn = null);
	  for (; 0 < pc.length && (c = pc[0], null === c.blockedOn);) vc(c), null === c.blockedOn && pc.shift();
	}
	function Dc(a, b) {
	  var c = {};
	  c[a.toLowerCase()] = b.toLowerCase();
	  c["Webkit" + a] = "webkit" + b;
	  c["Moz" + a] = "moz" + b;
	  return c;
	}
	var Ec = {
	    animationend: Dc("Animation", "AnimationEnd"),
	    animationiteration: Dc("Animation", "AnimationIteration"),
	    animationstart: Dc("Animation", "AnimationStart"),
	    transitionend: Dc("Transition", "TransitionEnd")
	  },
	  Fc = {},
	  Gc = {};
	fa && (Gc = document.createElement("div").style, "AnimationEvent" in window || (delete Ec.animationend.animation, delete Ec.animationiteration.animation, delete Ec.animationstart.animation), "TransitionEvent" in window || delete Ec.transitionend.transition);
	function Hc(a) {
	  if (Fc[a]) return Fc[a];
	  if (!Ec[a]) return a;
	  var b = Ec[a],
	    c;
	  for (c in b) if (b.hasOwnProperty(c) && c in Gc) return Fc[a] = b[c];
	  return a;
	}
	var Ic = Hc("animationend"),
	  Jc = Hc("animationiteration"),
	  Kc = Hc("animationstart"),
	  Lc = Hc("transitionend"),
	  Mc = new Map(),
	  Nc = new Map(),
	  Oc = ["abort", "abort", Ic, "animationEnd", Jc, "animationIteration", Kc, "animationStart", "canplay", "canPlay", "canplaythrough", "canPlayThrough", "durationchange", "durationChange", "emptied", "emptied", "encrypted", "encrypted", "ended", "ended", "error", "error", "gotpointercapture", "gotPointerCapture", "load", "load", "loadeddata", "loadedData", "loadedmetadata", "loadedMetadata", "loadstart", "loadStart", "lostpointercapture", "lostPointerCapture", "playing", "playing", "progress", "progress", "seeking", "seeking", "stalled", "stalled", "suspend", "suspend", "timeupdate", "timeUpdate", Lc, "transitionEnd", "waiting", "waiting"];
	function Pc(a, b) {
	  for (var c = 0; c < a.length; c += 2) {
	    var d = a[c],
	      e = a[c + 1];
	    e = "on" + (e[0].toUpperCase() + e.slice(1));
	    Nc.set(d, b);
	    Mc.set(d, e);
	    da(e, [d]);
	  }
	}
	var Qc = scheduler.unstable_now;
	Qc();
	var F$1 = 8;
	function Rc(a) {
	  if (0 !== (1 & a)) return F$1 = 15, 1;
	  if (0 !== (2 & a)) return F$1 = 14, 2;
	  if (0 !== (4 & a)) return F$1 = 13, 4;
	  var b = 24 & a;
	  if (0 !== b) return F$1 = 12, b;
	  if (0 !== (a & 32)) return F$1 = 11, 32;
	  b = 192 & a;
	  if (0 !== b) return F$1 = 10, b;
	  if (0 !== (a & 256)) return F$1 = 9, 256;
	  b = 3584 & a;
	  if (0 !== b) return F$1 = 8, b;
	  if (0 !== (a & 4096)) return F$1 = 7, 4096;
	  b = 4186112 & a;
	  if (0 !== b) return F$1 = 6, b;
	  b = 62914560 & a;
	  if (0 !== b) return F$1 = 5, b;
	  if (a & 67108864) return F$1 = 4, 67108864;
	  if (0 !== (a & 134217728)) return F$1 = 3, 134217728;
	  b = 805306368 & a;
	  if (0 !== b) return F$1 = 2, b;
	  if (0 !== (1073741824 & a)) return F$1 = 1, 1073741824;
	  F$1 = 8;
	  return a;
	}
	function Sc(a) {
	  switch (a) {
	    case 99:
	      return 15;
	    case 98:
	      return 10;
	    case 97:
	    case 96:
	      return 8;
	    case 95:
	      return 2;
	    default:
	      return 0;
	  }
	}
	function Tc(a) {
	  switch (a) {
	    case 15:
	    case 14:
	      return 99;
	    case 13:
	    case 12:
	    case 11:
	    case 10:
	      return 98;
	    case 9:
	    case 8:
	    case 7:
	    case 6:
	    case 4:
	    case 5:
	      return 97;
	    case 3:
	    case 2:
	    case 1:
	      return 95;
	    case 0:
	      return 90;
	    default:
	      throw Error(y$2(358, a));
	  }
	}
	function Uc(a, b) {
	  var c = a.pendingLanes;
	  if (0 === c) return F$1 = 0;
	  var d = 0,
	    e = 0,
	    f = a.expiredLanes,
	    g = a.suspendedLanes,
	    h = a.pingedLanes;
	  if (0 !== f) d = f, e = F$1 = 15;else if (f = c & 134217727, 0 !== f) {
	    var k = f & ~g;
	    0 !== k ? (d = Rc(k), e = F$1) : (h &= f, 0 !== h && (d = Rc(h), e = F$1));
	  } else f = c & ~g, 0 !== f ? (d = Rc(f), e = F$1) : 0 !== h && (d = Rc(h), e = F$1);
	  if (0 === d) return 0;
	  d = 31 - Vc(d);
	  d = c & ((0 > d ? 0 : 1 << d) << 1) - 1;
	  if (0 !== b && b !== d && 0 === (b & g)) {
	    Rc(b);
	    if (e <= F$1) return b;
	    F$1 = e;
	  }
	  b = a.entangledLanes;
	  if (0 !== b) for (a = a.entanglements, b &= d; 0 < b;) c = 31 - Vc(b), e = 1 << c, d |= a[c], b &= ~e;
	  return d;
	}
	function Wc(a) {
	  a = a.pendingLanes & -1073741825;
	  return 0 !== a ? a : a & 1073741824 ? 1073741824 : 0;
	}
	function Xc(a, b) {
	  switch (a) {
	    case 15:
	      return 1;
	    case 14:
	      return 2;
	    case 12:
	      return a = Yc(24 & ~b), 0 === a ? Xc(10, b) : a;
	    case 10:
	      return a = Yc(192 & ~b), 0 === a ? Xc(8, b) : a;
	    case 8:
	      return a = Yc(3584 & ~b), 0 === a && (a = Yc(4186112 & ~b), 0 === a && (a = 512)), a;
	    case 2:
	      return b = Yc(805306368 & ~b), 0 === b && (b = 268435456), b;
	  }
	  throw Error(y$2(358, a));
	}
	function Yc(a) {
	  return a & -a;
	}
	function Zc(a) {
	  for (var b = [], c = 0; 31 > c; c++) b.push(a);
	  return b;
	}
	function $c(a, b, c) {
	  a.pendingLanes |= b;
	  var d = b - 1;
	  a.suspendedLanes &= d;
	  a.pingedLanes &= d;
	  a = a.eventTimes;
	  b = 31 - Vc(b);
	  a[b] = c;
	}
	var Vc = Math.clz32 ? Math.clz32 : ad,
	  bd = Math.log,
	  cd = Math.LN2;
	function ad(a) {
	  return 0 === a ? 32 : 31 - (bd(a) / cd | 0) | 0;
	}
	var dd = scheduler.unstable_UserBlockingPriority,
	  ed = scheduler.unstable_runWithPriority,
	  fd = !0;
	function gd(a, b, c, d) {
	  Kb || Ib();
	  var e = hd,
	    f = Kb;
	  Kb = !0;
	  try {
	    Hb(e, a, b, c, d);
	  } finally {
	    (Kb = f) || Mb();
	  }
	}
	function id(a, b, c, d) {
	  ed(dd, hd.bind(null, a, b, c, d));
	}
	function hd(a, b, c, d) {
	  if (fd) {
	    var e;
	    if ((e = 0 === (b & 4)) && 0 < jc.length && -1 < qc.indexOf(a)) a = rc(null, a, b, c, d), jc.push(a);else {
	      var f = yc(a, b, c, d);
	      if (null === f) e && sc(a, d);else {
	        if (e) {
	          if (-1 < qc.indexOf(a)) {
	            a = rc(f, a, b, c, d);
	            jc.push(a);
	            return;
	          }
	          if (uc(f, a, b, c, d)) return;
	          sc(a, d);
	        }
	        jd(a, b, d, null, c);
	      }
	    }
	  }
	}
	function yc(a, b, c, d) {
	  var e = xb(d);
	  e = wc(e);
	  if (null !== e) {
	    var f = Zb(e);
	    if (null === f) e = null;else {
	      var g = f.tag;
	      if (13 === g) {
	        e = $b(f);
	        if (null !== e) return e;
	        e = null;
	      } else if (3 === g) {
	        if (f.stateNode.hydrate) return 3 === f.tag ? f.stateNode.containerInfo : null;
	        e = null;
	      } else f !== e && (e = null);
	    }
	  }
	  jd(a, b, d, e, c);
	  return null;
	}
	var kd = null,
	  ld = null,
	  md = null;
	function nd() {
	  if (md) return md;
	  var a,
	    b = ld,
	    c = b.length,
	    d,
	    e = "value" in kd ? kd.value : kd.textContent,
	    f = e.length;
	  for (a = 0; a < c && b[a] === e[a]; a++);
	  var g = c - a;
	  for (d = 1; d <= g && b[c - d] === e[f - d]; d++);
	  return md = e.slice(a, 1 < d ? 1 - d : void 0);
	}
	function od(a) {
	  var b = a.keyCode;
	  "charCode" in a ? (a = a.charCode, 0 === a && 13 === b && (a = 13)) : a = b;
	  10 === a && (a = 13);
	  return 32 <= a || 13 === a ? a : 0;
	}
	function pd() {
	  return !0;
	}
	function qd() {
	  return !1;
	}
	function rd(a) {
	  function b(b, d, e, f, g) {
	    this._reactName = b;
	    this._targetInst = e;
	    this.type = d;
	    this.nativeEvent = f;
	    this.target = g;
	    this.currentTarget = null;
	    for (var c in a) a.hasOwnProperty(c) && (b = a[c], this[c] = b ? b(f) : f[c]);
	    this.isDefaultPrevented = (null != f.defaultPrevented ? f.defaultPrevented : !1 === f.returnValue) ? pd : qd;
	    this.isPropagationStopped = qd;
	    return this;
	  }
	  objectAssign(b.prototype, {
	    preventDefault: function () {
	      this.defaultPrevented = !0;
	      var a = this.nativeEvent;
	      a && (a.preventDefault ? a.preventDefault() : "unknown" !== typeof a.returnValue && (a.returnValue = !1), this.isDefaultPrevented = pd);
	    },
	    stopPropagation: function () {
	      var a = this.nativeEvent;
	      a && (a.stopPropagation ? a.stopPropagation() : "unknown" !== typeof a.cancelBubble && (a.cancelBubble = !0), this.isPropagationStopped = pd);
	    },
	    persist: function () {},
	    isPersistent: pd
	  });
	  return b;
	}
	var sd = {
	    eventPhase: 0,
	    bubbles: 0,
	    cancelable: 0,
	    timeStamp: function (a) {
	      return a.timeStamp || Date.now();
	    },
	    defaultPrevented: 0,
	    isTrusted: 0
	  },
	  td = rd(sd),
	  ud = objectAssign({}, sd, {
	    view: 0,
	    detail: 0
	  }),
	  vd = rd(ud),
	  wd,
	  xd,
	  yd,
	  Ad = objectAssign({}, ud, {
	    screenX: 0,
	    screenY: 0,
	    clientX: 0,
	    clientY: 0,
	    pageX: 0,
	    pageY: 0,
	    ctrlKey: 0,
	    shiftKey: 0,
	    altKey: 0,
	    metaKey: 0,
	    getModifierState: zd,
	    button: 0,
	    buttons: 0,
	    relatedTarget: function (a) {
	      return void 0 === a.relatedTarget ? a.fromElement === a.srcElement ? a.toElement : a.fromElement : a.relatedTarget;
	    },
	    movementX: function (a) {
	      if ("movementX" in a) return a.movementX;
	      a !== yd && (yd && "mousemove" === a.type ? (wd = a.screenX - yd.screenX, xd = a.screenY - yd.screenY) : xd = wd = 0, yd = a);
	      return wd;
	    },
	    movementY: function (a) {
	      return "movementY" in a ? a.movementY : xd;
	    }
	  }),
	  Bd = rd(Ad),
	  Cd = objectAssign({}, Ad, {
	    dataTransfer: 0
	  }),
	  Dd = rd(Cd),
	  Ed = objectAssign({}, ud, {
	    relatedTarget: 0
	  }),
	  Fd = rd(Ed),
	  Gd = objectAssign({}, sd, {
	    animationName: 0,
	    elapsedTime: 0,
	    pseudoElement: 0
	  }),
	  Hd = rd(Gd),
	  Id = objectAssign({}, sd, {
	    clipboardData: function (a) {
	      return "clipboardData" in a ? a.clipboardData : window.clipboardData;
	    }
	  }),
	  Jd = rd(Id),
	  Kd = objectAssign({}, sd, {
	    data: 0
	  }),
	  Ld = rd(Kd),
	  Md = {
	    Esc: "Escape",
	    Spacebar: " ",
	    Left: "ArrowLeft",
	    Up: "ArrowUp",
	    Right: "ArrowRight",
	    Down: "ArrowDown",
	    Del: "Delete",
	    Win: "OS",
	    Menu: "ContextMenu",
	    Apps: "ContextMenu",
	    Scroll: "ScrollLock",
	    MozPrintableKey: "Unidentified"
	  },
	  Nd = {
	    8: "Backspace",
	    9: "Tab",
	    12: "Clear",
	    13: "Enter",
	    16: "Shift",
	    17: "Control",
	    18: "Alt",
	    19: "Pause",
	    20: "CapsLock",
	    27: "Escape",
	    32: " ",
	    33: "PageUp",
	    34: "PageDown",
	    35: "End",
	    36: "Home",
	    37: "ArrowLeft",
	    38: "ArrowUp",
	    39: "ArrowRight",
	    40: "ArrowDown",
	    45: "Insert",
	    46: "Delete",
	    112: "F1",
	    113: "F2",
	    114: "F3",
	    115: "F4",
	    116: "F5",
	    117: "F6",
	    118: "F7",
	    119: "F8",
	    120: "F9",
	    121: "F10",
	    122: "F11",
	    123: "F12",
	    144: "NumLock",
	    145: "ScrollLock",
	    224: "Meta"
	  },
	  Od = {
	    Alt: "altKey",
	    Control: "ctrlKey",
	    Meta: "metaKey",
	    Shift: "shiftKey"
	  };
	function Pd(a) {
	  var b = this.nativeEvent;
	  return b.getModifierState ? b.getModifierState(a) : (a = Od[a]) ? !!b[a] : !1;
	}
	function zd() {
	  return Pd;
	}
	var Qd = objectAssign({}, ud, {
	    key: function (a) {
	      if (a.key) {
	        var b = Md[a.key] || a.key;
	        if ("Unidentified" !== b) return b;
	      }
	      return "keypress" === a.type ? (a = od(a), 13 === a ? "Enter" : String.fromCharCode(a)) : "keydown" === a.type || "keyup" === a.type ? Nd[a.keyCode] || "Unidentified" : "";
	    },
	    code: 0,
	    location: 0,
	    ctrlKey: 0,
	    shiftKey: 0,
	    altKey: 0,
	    metaKey: 0,
	    repeat: 0,
	    locale: 0,
	    getModifierState: zd,
	    charCode: function (a) {
	      return "keypress" === a.type ? od(a) : 0;
	    },
	    keyCode: function (a) {
	      return "keydown" === a.type || "keyup" === a.type ? a.keyCode : 0;
	    },
	    which: function (a) {
	      return "keypress" === a.type ? od(a) : "keydown" === a.type || "keyup" === a.type ? a.keyCode : 0;
	    }
	  }),
	  Rd = rd(Qd),
	  Sd = objectAssign({}, Ad, {
	    pointerId: 0,
	    width: 0,
	    height: 0,
	    pressure: 0,
	    tangentialPressure: 0,
	    tiltX: 0,
	    tiltY: 0,
	    twist: 0,
	    pointerType: 0,
	    isPrimary: 0
	  }),
	  Td = rd(Sd),
	  Ud = objectAssign({}, ud, {
	    touches: 0,
	    targetTouches: 0,
	    changedTouches: 0,
	    altKey: 0,
	    metaKey: 0,
	    ctrlKey: 0,
	    shiftKey: 0,
	    getModifierState: zd
	  }),
	  Vd = rd(Ud),
	  Wd = objectAssign({}, sd, {
	    propertyName: 0,
	    elapsedTime: 0,
	    pseudoElement: 0
	  }),
	  Xd = rd(Wd),
	  Yd = objectAssign({}, Ad, {
	    deltaX: function (a) {
	      return "deltaX" in a ? a.deltaX : "wheelDeltaX" in a ? -a.wheelDeltaX : 0;
	    },
	    deltaY: function (a) {
	      return "deltaY" in a ? a.deltaY : "wheelDeltaY" in a ? -a.wheelDeltaY : "wheelDelta" in a ? -a.wheelDelta : 0;
	    },
	    deltaZ: 0,
	    deltaMode: 0
	  }),
	  Zd = rd(Yd),
	  $d = [9, 13, 27, 32],
	  ae$1 = fa && "CompositionEvent" in window,
	  be = null;
	fa && "documentMode" in document && (be = document.documentMode);
	var ce$1 = fa && "TextEvent" in window && !be,
	  de = fa && (!ae$1 || be && 8 < be && 11 >= be),
	  ee$1 = String.fromCharCode(32),
	  fe = !1;
	function ge(a, b) {
	  switch (a) {
	    case "keyup":
	      return -1 !== $d.indexOf(b.keyCode);
	    case "keydown":
	      return 229 !== b.keyCode;
	    case "keypress":
	    case "mousedown":
	    case "focusout":
	      return !0;
	    default:
	      return !1;
	  }
	}
	function he(a) {
	  a = a.detail;
	  return "object" === typeof a && "data" in a ? a.data : null;
	}
	var ie$1 = !1;
	function je(a, b) {
	  switch (a) {
	    case "compositionend":
	      return he(b);
	    case "keypress":
	      if (32 !== b.which) return null;
	      fe = !0;
	      return ee$1;
	    case "textInput":
	      return a = b.data, a === ee$1 && fe ? null : a;
	    default:
	      return null;
	  }
	}
	function ke(a, b) {
	  if (ie$1) return "compositionend" === a || !ae$1 && ge(a, b) ? (a = nd(), md = ld = kd = null, ie$1 = !1, a) : null;
	  switch (a) {
	    case "paste":
	      return null;
	    case "keypress":
	      if (!(b.ctrlKey || b.altKey || b.metaKey) || b.ctrlKey && b.altKey) {
	        if (b.char && 1 < b.char.length) return b.char;
	        if (b.which) return String.fromCharCode(b.which);
	      }
	      return null;
	    case "compositionend":
	      return de && "ko" !== b.locale ? null : b.data;
	    default:
	      return null;
	  }
	}
	var le$1 = {
	  color: !0,
	  date: !0,
	  datetime: !0,
	  "datetime-local": !0,
	  email: !0,
	  month: !0,
	  number: !0,
	  password: !0,
	  range: !0,
	  search: !0,
	  tel: !0,
	  text: !0,
	  time: !0,
	  url: !0,
	  week: !0
	};
	function me(a) {
	  var b = a && a.nodeName && a.nodeName.toLowerCase();
	  return "input" === b ? !!le$1[a.type] : "textarea" === b ? !0 : !1;
	}
	function ne$1(a, b, c, d) {
	  Eb(d);
	  b = oe$1(b, "onChange");
	  0 < b.length && (c = new td("onChange", "change", null, c, d), a.push({
	    event: c,
	    listeners: b
	  }));
	}
	var pe$1 = null,
	  qe = null;
	function re$1(a) {
	  se$1(a, 0);
	}
	function te$1(a) {
	  var b = ue$1(a);
	  if (Wa(b)) return a;
	}
	function ve$1(a, b) {
	  if ("change" === a) return b;
	}
	var we = !1;
	if (fa) {
	  var xe;
	  if (fa) {
	    var ye = "oninput" in document;
	    if (!ye) {
	      var ze = document.createElement("div");
	      ze.setAttribute("oninput", "return;");
	      ye = "function" === typeof ze.oninput;
	    }
	    xe = ye;
	  } else xe = !1;
	  we = xe && (!document.documentMode || 9 < document.documentMode);
	}
	function Ae() {
	  pe$1 && (pe$1.detachEvent("onpropertychange", Be), qe = pe$1 = null);
	}
	function Be(a) {
	  if ("value" === a.propertyName && te$1(qe)) {
	    var b = [];
	    ne$1(b, qe, a, xb(a));
	    a = re$1;
	    if (Kb) a(b);else {
	      Kb = !0;
	      try {
	        Gb(a, b);
	      } finally {
	        Kb = !1, Mb();
	      }
	    }
	  }
	}
	function Ce(a, b, c) {
	  "focusin" === a ? (Ae(), pe$1 = b, qe = c, pe$1.attachEvent("onpropertychange", Be)) : "focusout" === a && Ae();
	}
	function De(a) {
	  if ("selectionchange" === a || "keyup" === a || "keydown" === a) return te$1(qe);
	}
	function Ee(a, b) {
	  if ("click" === a) return te$1(b);
	}
	function Fe(a, b) {
	  if ("input" === a || "change" === a) return te$1(b);
	}
	function Ge(a, b) {
	  return a === b && (0 !== a || 1 / a === 1 / b) || a !== a && b !== b;
	}
	var He = "function" === typeof Object.is ? Object.is : Ge,
	  Ie = Object.prototype.hasOwnProperty;
	function Je(a, b) {
	  if (He(a, b)) return !0;
	  if ("object" !== typeof a || null === a || "object" !== typeof b || null === b) return !1;
	  var c = Object.keys(a),
	    d = Object.keys(b);
	  if (c.length !== d.length) return !1;
	  for (d = 0; d < c.length; d++) if (!Ie.call(b, c[d]) || !He(a[c[d]], b[c[d]])) return !1;
	  return !0;
	}
	function Ke(a) {
	  for (; a && a.firstChild;) a = a.firstChild;
	  return a;
	}
	function Le(a, b) {
	  var c = Ke(a);
	  a = 0;
	  for (var d; c;) {
	    if (3 === c.nodeType) {
	      d = a + c.textContent.length;
	      if (a <= b && d >= b) return {
	        node: c,
	        offset: b - a
	      };
	      a = d;
	    }
	    a: {
	      for (; c;) {
	        if (c.nextSibling) {
	          c = c.nextSibling;
	          break a;
	        }
	        c = c.parentNode;
	      }
	      c = void 0;
	    }
	    c = Ke(c);
	  }
	}
	function Me(a, b) {
	  return a && b ? a === b ? !0 : a && 3 === a.nodeType ? !1 : b && 3 === b.nodeType ? Me(a, b.parentNode) : "contains" in a ? a.contains(b) : a.compareDocumentPosition ? !!(a.compareDocumentPosition(b) & 16) : !1 : !1;
	}
	function Ne() {
	  for (var a = window, b = Xa(); b instanceof a.HTMLIFrameElement;) {
	    try {
	      var c = "string" === typeof b.contentWindow.location.href;
	    } catch (d) {
	      c = !1;
	    }
	    if (c) a = b.contentWindow;else break;
	    b = Xa(a.document);
	  }
	  return b;
	}
	function Oe(a) {
	  var b = a && a.nodeName && a.nodeName.toLowerCase();
	  return b && ("input" === b && ("text" === a.type || "search" === a.type || "tel" === a.type || "url" === a.type || "password" === a.type) || "textarea" === b || "true" === a.contentEditable);
	}
	var Pe = fa && "documentMode" in document && 11 >= document.documentMode,
	  Qe = null,
	  Re = null,
	  Se = null,
	  Te = !1;
	function Ue(a, b, c) {
	  var d = c.window === c ? c.document : 9 === c.nodeType ? c : c.ownerDocument;
	  Te || null == Qe || Qe !== Xa(d) || (d = Qe, "selectionStart" in d && Oe(d) ? d = {
	    start: d.selectionStart,
	    end: d.selectionEnd
	  } : (d = (d.ownerDocument && d.ownerDocument.defaultView || window).getSelection(), d = {
	    anchorNode: d.anchorNode,
	    anchorOffset: d.anchorOffset,
	    focusNode: d.focusNode,
	    focusOffset: d.focusOffset
	  }), Se && Je(Se, d) || (Se = d, d = oe$1(Re, "onSelect"), 0 < d.length && (b = new td("onSelect", "select", null, b, c), a.push({
	    event: b,
	    listeners: d
	  }), b.target = Qe)));
	}
	Pc("cancel cancel click click close close contextmenu contextMenu copy copy cut cut auxclick auxClick dblclick doubleClick dragend dragEnd dragstart dragStart drop drop focusin focus focusout blur input input invalid invalid keydown keyDown keypress keyPress keyup keyUp mousedown mouseDown mouseup mouseUp paste paste pause pause play play pointercancel pointerCancel pointerdown pointerDown pointerup pointerUp ratechange rateChange reset reset seeked seeked submit submit touchcancel touchCancel touchend touchEnd touchstart touchStart volumechange volumeChange".split(" "), 0);
	Pc("drag drag dragenter dragEnter dragexit dragExit dragleave dragLeave dragover dragOver mousemove mouseMove mouseout mouseOut mouseover mouseOver pointermove pointerMove pointerout pointerOut pointerover pointerOver scroll scroll toggle toggle touchmove touchMove wheel wheel".split(" "), 1);
	Pc(Oc, 2);
	for (var Ve = "change selectionchange textInput compositionstart compositionend compositionupdate".split(" "), We = 0; We < Ve.length; We++) Nc.set(Ve[We], 0);
	ea("onMouseEnter", ["mouseout", "mouseover"]);
	ea("onMouseLeave", ["mouseout", "mouseover"]);
	ea("onPointerEnter", ["pointerout", "pointerover"]);
	ea("onPointerLeave", ["pointerout", "pointerover"]);
	da("onChange", "change click focusin focusout input keydown keyup selectionchange".split(" "));
	da("onSelect", "focusout contextmenu dragend focusin keydown keyup mousedown mouseup selectionchange".split(" "));
	da("onBeforeInput", ["compositionend", "keypress", "textInput", "paste"]);
	da("onCompositionEnd", "compositionend focusout keydown keypress keyup mousedown".split(" "));
	da("onCompositionStart", "compositionstart focusout keydown keypress keyup mousedown".split(" "));
	da("onCompositionUpdate", "compositionupdate focusout keydown keypress keyup mousedown".split(" "));
	var Xe = "abort canplay canplaythrough durationchange emptied encrypted ended error loadeddata loadedmetadata loadstart pause play playing progress ratechange seeked seeking stalled suspend timeupdate volumechange waiting".split(" "),
	  Ye = new Set("cancel close invalid load scroll toggle".split(" ").concat(Xe));
	function Ze(a, b, c) {
	  var d = a.type || "unknown-event";
	  a.currentTarget = c;
	  Yb(d, b, void 0, a);
	  a.currentTarget = null;
	}
	function se$1(a, b) {
	  b = 0 !== (b & 4);
	  for (var c = 0; c < a.length; c++) {
	    var d = a[c],
	      e = d.event;
	    d = d.listeners;
	    a: {
	      var f = void 0;
	      if (b) for (var g = d.length - 1; 0 <= g; g--) {
	        var h = d[g],
	          k = h.instance,
	          l = h.currentTarget;
	        h = h.listener;
	        if (k !== f && e.isPropagationStopped()) break a;
	        Ze(e, h, l);
	        f = k;
	      } else for (g = 0; g < d.length; g++) {
	        h = d[g];
	        k = h.instance;
	        l = h.currentTarget;
	        h = h.listener;
	        if (k !== f && e.isPropagationStopped()) break a;
	        Ze(e, h, l);
	        f = k;
	      }
	    }
	  }
	  if (Ub) throw a = Vb, Ub = !1, Vb = null, a;
	}
	function G$1(a, b) {
	  var c = $e(b),
	    d = a + "__bubble";
	  c.has(d) || (af(b, a, 2, !1), c.add(d));
	}
	var bf = "_reactListening" + Math.random().toString(36).slice(2);
	function cf(a) {
	  a[bf] || (a[bf] = !0, ba.forEach(function (b) {
	    Ye.has(b) || df(b, !1, a, null);
	    df(b, !0, a, null);
	  }));
	}
	function df(a, b, c, d) {
	  var e = 4 < arguments.length && void 0 !== arguments[4] ? arguments[4] : 0,
	    f = c;
	  "selectionchange" === a && 9 !== c.nodeType && (f = c.ownerDocument);
	  if (null !== d && !b && Ye.has(a)) {
	    if ("scroll" !== a) return;
	    e |= 2;
	    f = d;
	  }
	  var g = $e(f),
	    h = a + "__" + (b ? "capture" : "bubble");
	  g.has(h) || (b && (e |= 4), af(f, a, e, b), g.add(h));
	}
	function af(a, b, c, d) {
	  var e = Nc.get(b);
	  switch (void 0 === e ? 2 : e) {
	    case 0:
	      e = gd;
	      break;
	    case 1:
	      e = id;
	      break;
	    default:
	      e = hd;
	  }
	  c = e.bind(null, b, c, a);
	  e = void 0;
	  !Pb || "touchstart" !== b && "touchmove" !== b && "wheel" !== b || (e = !0);
	  d ? void 0 !== e ? a.addEventListener(b, c, {
	    capture: !0,
	    passive: e
	  }) : a.addEventListener(b, c, !0) : void 0 !== e ? a.addEventListener(b, c, {
	    passive: e
	  }) : a.addEventListener(b, c, !1);
	}
	function jd(a, b, c, d, e) {
	  var f = d;
	  if (0 === (b & 1) && 0 === (b & 2) && null !== d) a: for (;;) {
	    if (null === d) return;
	    var g = d.tag;
	    if (3 === g || 4 === g) {
	      var h = d.stateNode.containerInfo;
	      if (h === e || 8 === h.nodeType && h.parentNode === e) break;
	      if (4 === g) for (g = d.return; null !== g;) {
	        var k = g.tag;
	        if (3 === k || 4 === k) if (k = g.stateNode.containerInfo, k === e || 8 === k.nodeType && k.parentNode === e) return;
	        g = g.return;
	      }
	      for (; null !== h;) {
	        g = wc(h);
	        if (null === g) return;
	        k = g.tag;
	        if (5 === k || 6 === k) {
	          d = f = g;
	          continue a;
	        }
	        h = h.parentNode;
	      }
	    }
	    d = d.return;
	  }
	  Nb(function () {
	    var d = f,
	      e = xb(c),
	      g = [];
	    a: {
	      var h = Mc.get(a);
	      if (void 0 !== h) {
	        var k = td,
	          x = a;
	        switch (a) {
	          case "keypress":
	            if (0 === od(c)) break a;
	          case "keydown":
	          case "keyup":
	            k = Rd;
	            break;
	          case "focusin":
	            x = "focus";
	            k = Fd;
	            break;
	          case "focusout":
	            x = "blur";
	            k = Fd;
	            break;
	          case "beforeblur":
	          case "afterblur":
	            k = Fd;
	            break;
	          case "click":
	            if (2 === c.button) break a;
	          case "auxclick":
	          case "dblclick":
	          case "mousedown":
	          case "mousemove":
	          case "mouseup":
	          case "mouseout":
	          case "mouseover":
	          case "contextmenu":
	            k = Bd;
	            break;
	          case "drag":
	          case "dragend":
	          case "dragenter":
	          case "dragexit":
	          case "dragleave":
	          case "dragover":
	          case "dragstart":
	          case "drop":
	            k = Dd;
	            break;
	          case "touchcancel":
	          case "touchend":
	          case "touchmove":
	          case "touchstart":
	            k = Vd;
	            break;
	          case Ic:
	          case Jc:
	          case Kc:
	            k = Hd;
	            break;
	          case Lc:
	            k = Xd;
	            break;
	          case "scroll":
	            k = vd;
	            break;
	          case "wheel":
	            k = Zd;
	            break;
	          case "copy":
	          case "cut":
	          case "paste":
	            k = Jd;
	            break;
	          case "gotpointercapture":
	          case "lostpointercapture":
	          case "pointercancel":
	          case "pointerdown":
	          case "pointermove":
	          case "pointerout":
	          case "pointerover":
	          case "pointerup":
	            k = Td;
	        }
	        var w = 0 !== (b & 4),
	          z = !w && "scroll" === a,
	          u = w ? null !== h ? h + "Capture" : null : h;
	        w = [];
	        for (var t = d, q; null !== t;) {
	          q = t;
	          var v = q.stateNode;
	          5 === q.tag && null !== v && (q = v, null !== u && (v = Ob(t, u), null != v && w.push(ef(t, v, q))));
	          if (z) break;
	          t = t.return;
	        }
	        0 < w.length && (h = new k(h, x, null, c, e), g.push({
	          event: h,
	          listeners: w
	        }));
	      }
	    }
	    if (0 === (b & 7)) {
	      a: {
	        h = "mouseover" === a || "pointerover" === a;
	        k = "mouseout" === a || "pointerout" === a;
	        if (h && 0 === (b & 16) && (x = c.relatedTarget || c.fromElement) && (wc(x) || x[ff])) break a;
	        if (k || h) {
	          h = e.window === e ? e : (h = e.ownerDocument) ? h.defaultView || h.parentWindow : window;
	          if (k) {
	            if (x = c.relatedTarget || c.toElement, k = d, x = x ? wc(x) : null, null !== x && (z = Zb(x), x !== z || 5 !== x.tag && 6 !== x.tag)) x = null;
	          } else k = null, x = d;
	          if (k !== x) {
	            w = Bd;
	            v = "onMouseLeave";
	            u = "onMouseEnter";
	            t = "mouse";
	            if ("pointerout" === a || "pointerover" === a) w = Td, v = "onPointerLeave", u = "onPointerEnter", t = "pointer";
	            z = null == k ? h : ue$1(k);
	            q = null == x ? h : ue$1(x);
	            h = new w(v, t + "leave", k, c, e);
	            h.target = z;
	            h.relatedTarget = q;
	            v = null;
	            wc(e) === d && (w = new w(u, t + "enter", x, c, e), w.target = q, w.relatedTarget = z, v = w);
	            z = v;
	            if (k && x) b: {
	              w = k;
	              u = x;
	              t = 0;
	              for (q = w; q; q = gf(q)) t++;
	              q = 0;
	              for (v = u; v; v = gf(v)) q++;
	              for (; 0 < t - q;) w = gf(w), t--;
	              for (; 0 < q - t;) u = gf(u), q--;
	              for (; t--;) {
	                if (w === u || null !== u && w === u.alternate) break b;
	                w = gf(w);
	                u = gf(u);
	              }
	              w = null;
	            } else w = null;
	            null !== k && hf(g, h, k, w, !1);
	            null !== x && null !== z && hf(g, z, x, w, !0);
	          }
	        }
	      }
	      a: {
	        h = d ? ue$1(d) : window;
	        k = h.nodeName && h.nodeName.toLowerCase();
	        if ("select" === k || "input" === k && "file" === h.type) var J = ve$1;else if (me(h)) {
	          if (we) J = Fe;else {
	            J = De;
	            var K = Ce;
	          }
	        } else (k = h.nodeName) && "input" === k.toLowerCase() && ("checkbox" === h.type || "radio" === h.type) && (J = Ee);
	        if (J && (J = J(a, d))) {
	          ne$1(g, J, c, e);
	          break a;
	        }
	        K && K(a, h, d);
	        "focusout" === a && (K = h._wrapperState) && K.controlled && "number" === h.type && bb(h, "number", h.value);
	      }
	      K = d ? ue$1(d) : window;
	      switch (a) {
	        case "focusin":
	          if (me(K) || "true" === K.contentEditable) Qe = K, Re = d, Se = null;
	          break;
	        case "focusout":
	          Se = Re = Qe = null;
	          break;
	        case "mousedown":
	          Te = !0;
	          break;
	        case "contextmenu":
	        case "mouseup":
	        case "dragend":
	          Te = !1;
	          Ue(g, c, e);
	          break;
	        case "selectionchange":
	          if (Pe) break;
	        case "keydown":
	        case "keyup":
	          Ue(g, c, e);
	      }
	      var Q;
	      if (ae$1) b: {
	        switch (a) {
	          case "compositionstart":
	            var L = "onCompositionStart";
	            break b;
	          case "compositionend":
	            L = "onCompositionEnd";
	            break b;
	          case "compositionupdate":
	            L = "onCompositionUpdate";
	            break b;
	        }
	        L = void 0;
	      } else ie$1 ? ge(a, c) && (L = "onCompositionEnd") : "keydown" === a && 229 === c.keyCode && (L = "onCompositionStart");
	      L && (de && "ko" !== c.locale && (ie$1 || "onCompositionStart" !== L ? "onCompositionEnd" === L && ie$1 && (Q = nd()) : (kd = e, ld = "value" in kd ? kd.value : kd.textContent, ie$1 = !0)), K = oe$1(d, L), 0 < K.length && (L = new Ld(L, a, null, c, e), g.push({
	        event: L,
	        listeners: K
	      }), Q ? L.data = Q : (Q = he(c), null !== Q && (L.data = Q))));
	      if (Q = ce$1 ? je(a, c) : ke(a, c)) d = oe$1(d, "onBeforeInput"), 0 < d.length && (e = new Ld("onBeforeInput", "beforeinput", null, c, e), g.push({
	        event: e,
	        listeners: d
	      }), e.data = Q);
	    }
	    se$1(g, b);
	  });
	}
	function ef(a, b, c) {
	  return {
	    instance: a,
	    listener: b,
	    currentTarget: c
	  };
	}
	function oe$1(a, b) {
	  for (var c = b + "Capture", d = []; null !== a;) {
	    var e = a,
	      f = e.stateNode;
	    5 === e.tag && null !== f && (e = f, f = Ob(a, c), null != f && d.unshift(ef(a, f, e)), f = Ob(a, b), null != f && d.push(ef(a, f, e)));
	    a = a.return;
	  }
	  return d;
	}
	function gf(a) {
	  if (null === a) return null;
	  do a = a.return; while (a && 5 !== a.tag);
	  return a ? a : null;
	}
	function hf(a, b, c, d, e) {
	  for (var f = b._reactName, g = []; null !== c && c !== d;) {
	    var h = c,
	      k = h.alternate,
	      l = h.stateNode;
	    if (null !== k && k === d) break;
	    5 === h.tag && null !== l && (h = l, e ? (k = Ob(c, f), null != k && g.unshift(ef(c, k, h))) : e || (k = Ob(c, f), null != k && g.push(ef(c, k, h))));
	    c = c.return;
	  }
	  0 !== g.length && a.push({
	    event: b,
	    listeners: g
	  });
	}
	function jf() {}
	var kf = null,
	  lf = null;
	function mf(a, b) {
	  switch (a) {
	    case "button":
	    case "input":
	    case "select":
	    case "textarea":
	      return !!b.autoFocus;
	  }
	  return !1;
	}
	function nf(a, b) {
	  return "textarea" === a || "option" === a || "noscript" === a || "string" === typeof b.children || "number" === typeof b.children || "object" === typeof b.dangerouslySetInnerHTML && null !== b.dangerouslySetInnerHTML && null != b.dangerouslySetInnerHTML.__html;
	}
	var of = "function" === typeof setTimeout ? setTimeout : void 0,
	  pf = "function" === typeof clearTimeout ? clearTimeout : void 0;
	function qf(a) {
	  1 === a.nodeType ? a.textContent = "" : 9 === a.nodeType && (a = a.body, null != a && (a.textContent = ""));
	}
	function rf(a) {
	  for (; null != a; a = a.nextSibling) {
	    var b = a.nodeType;
	    if (1 === b || 3 === b) break;
	  }
	  return a;
	}
	function sf(a) {
	  a = a.previousSibling;
	  for (var b = 0; a;) {
	    if (8 === a.nodeType) {
	      var c = a.data;
	      if ("$" === c || "$!" === c || "$?" === c) {
	        if (0 === b) return a;
	        b--;
	      } else "/$" === c && b++;
	    }
	    a = a.previousSibling;
	  }
	  return null;
	}
	var tf = 0;
	function uf(a) {
	  return {
	    $$typeof: Ga,
	    toString: a,
	    valueOf: a
	  };
	}
	var vf = Math.random().toString(36).slice(2),
	  wf = "__reactFiber$" + vf,
	  xf = "__reactProps$" + vf,
	  ff = "__reactContainer$" + vf,
	  yf = "__reactEvents$" + vf;
	function wc(a) {
	  var b = a[wf];
	  if (b) return b;
	  for (var c = a.parentNode; c;) {
	    if (b = c[ff] || c[wf]) {
	      c = b.alternate;
	      if (null !== b.child || null !== c && null !== c.child) for (a = sf(a); null !== a;) {
	        if (c = a[wf]) return c;
	        a = sf(a);
	      }
	      return b;
	    }
	    a = c;
	    c = a.parentNode;
	  }
	  return null;
	}
	function Cb(a) {
	  a = a[wf] || a[ff];
	  return !a || 5 !== a.tag && 6 !== a.tag && 13 !== a.tag && 3 !== a.tag ? null : a;
	}
	function ue$1(a) {
	  if (5 === a.tag || 6 === a.tag) return a.stateNode;
	  throw Error(y$2(33));
	}
	function Db(a) {
	  return a[xf] || null;
	}
	function $e(a) {
	  var b = a[yf];
	  void 0 === b && (b = a[yf] = new Set());
	  return b;
	}
	var zf = [],
	  Af = -1;
	function Bf(a) {
	  return {
	    current: a
	  };
	}
	function H$1(a) {
	  0 > Af || (a.current = zf[Af], zf[Af] = null, Af--);
	}
	function I$1(a, b) {
	  Af++;
	  zf[Af] = a.current;
	  a.current = b;
	}
	var Cf = {},
	  M$1 = Bf(Cf),
	  N$1 = Bf(!1),
	  Df = Cf;
	function Ef(a, b) {
	  var c = a.type.contextTypes;
	  if (!c) return Cf;
	  var d = a.stateNode;
	  if (d && d.__reactInternalMemoizedUnmaskedChildContext === b) return d.__reactInternalMemoizedMaskedChildContext;
	  var e = {},
	    f;
	  for (f in c) e[f] = b[f];
	  d && (a = a.stateNode, a.__reactInternalMemoizedUnmaskedChildContext = b, a.__reactInternalMemoizedMaskedChildContext = e);
	  return e;
	}
	function Ff(a) {
	  a = a.childContextTypes;
	  return null !== a && void 0 !== a;
	}
	function Gf() {
	  H$1(N$1);
	  H$1(M$1);
	}
	function Hf(a, b, c) {
	  if (M$1.current !== Cf) throw Error(y$2(168));
	  I$1(M$1, b);
	  I$1(N$1, c);
	}
	function If(a, b, c) {
	  var d = a.stateNode;
	  a = b.childContextTypes;
	  if ("function" !== typeof d.getChildContext) return c;
	  d = d.getChildContext();
	  for (var e in d) if (!(e in a)) throw Error(y$2(108, Ra(b) || "Unknown", e));
	  return objectAssign({}, c, d);
	}
	function Jf(a) {
	  a = (a = a.stateNode) && a.__reactInternalMemoizedMergedChildContext || Cf;
	  Df = M$1.current;
	  I$1(M$1, a);
	  I$1(N$1, N$1.current);
	  return !0;
	}
	function Kf(a, b, c) {
	  var d = a.stateNode;
	  if (!d) throw Error(y$2(169));
	  c ? (a = If(a, b, Df), d.__reactInternalMemoizedMergedChildContext = a, H$1(N$1), H$1(M$1), I$1(M$1, a)) : H$1(N$1);
	  I$1(N$1, c);
	}
	var Lf = null,
	  Mf = null,
	  Nf = scheduler.unstable_runWithPriority,
	  Of = scheduler.unstable_scheduleCallback,
	  Pf = scheduler.unstable_cancelCallback,
	  Qf = scheduler.unstable_shouldYield,
	  Rf = scheduler.unstable_requestPaint,
	  Sf = scheduler.unstable_now,
	  Tf = scheduler.unstable_getCurrentPriorityLevel,
	  Uf = scheduler.unstable_ImmediatePriority,
	  Vf = scheduler.unstable_UserBlockingPriority,
	  Wf = scheduler.unstable_NormalPriority,
	  Xf = scheduler.unstable_LowPriority,
	  Yf = scheduler.unstable_IdlePriority,
	  Zf = {},
	  $f = void 0 !== Rf ? Rf : function () {},
	  ag = null,
	  bg = null,
	  cg = !1,
	  dg = Sf(),
	  O$1 = 1E4 > dg ? Sf : function () {
	    return Sf() - dg;
	  };
	function eg() {
	  switch (Tf()) {
	    case Uf:
	      return 99;
	    case Vf:
	      return 98;
	    case Wf:
	      return 97;
	    case Xf:
	      return 96;
	    case Yf:
	      return 95;
	    default:
	      throw Error(y$2(332));
	  }
	}
	function fg(a) {
	  switch (a) {
	    case 99:
	      return Uf;
	    case 98:
	      return Vf;
	    case 97:
	      return Wf;
	    case 96:
	      return Xf;
	    case 95:
	      return Yf;
	    default:
	      throw Error(y$2(332));
	  }
	}
	function gg(a, b) {
	  a = fg(a);
	  return Nf(a, b);
	}
	function hg(a, b, c) {
	  a = fg(a);
	  return Of(a, b, c);
	}
	function ig() {
	  if (null !== bg) {
	    var a = bg;
	    bg = null;
	    Pf(a);
	  }
	  jg();
	}
	function jg() {
	  if (!cg && null !== ag) {
	    cg = !0;
	    var a = 0;
	    try {
	      var b = ag;
	      gg(99, function () {
	        for (; a < b.length; a++) {
	          var c = b[a];
	          do c = c(!0); while (null !== c);
	        }
	      });
	      ag = null;
	    } catch (c) {
	      throw null !== ag && (ag = ag.slice(a + 1)), Of(Uf, ig), c;
	    } finally {
	      cg = !1;
	    }
	  }
	}
	var kg = ra.ReactCurrentBatchConfig;
	function lg(a, b) {
	  if (a && a.defaultProps) {
	    b = objectAssign({}, b);
	    a = a.defaultProps;
	    for (var c in a) void 0 === b[c] && (b[c] = a[c]);
	    return b;
	  }
	  return b;
	}
	var mg = Bf(null),
	  ng = null,
	  og = null,
	  pg = null;
	function qg() {
	  pg = og = ng = null;
	}
	function rg(a) {
	  var b = mg.current;
	  H$1(mg);
	  a.type._context._currentValue = b;
	}
	function sg(a, b) {
	  for (; null !== a;) {
	    var c = a.alternate;
	    if ((a.childLanes & b) === b) {
	      if (null === c || (c.childLanes & b) === b) break;else c.childLanes |= b;
	    } else a.childLanes |= b, null !== c && (c.childLanes |= b);
	    a = a.return;
	  }
	}
	function tg(a, b) {
	  ng = a;
	  pg = og = null;
	  a = a.dependencies;
	  null !== a && null !== a.firstContext && (0 !== (a.lanes & b) && (ug = !0), a.firstContext = null);
	}
	function vg(a, b) {
	  if (pg !== a && !1 !== b && 0 !== b) {
	    if ("number" !== typeof b || 1073741823 === b) pg = a, b = 1073741823;
	    b = {
	      context: a,
	      observedBits: b,
	      next: null
	    };
	    if (null === og) {
	      if (null === ng) throw Error(y$2(308));
	      og = b;
	      ng.dependencies = {
	        lanes: 0,
	        firstContext: b,
	        responders: null
	      };
	    } else og = og.next = b;
	  }
	  return a._currentValue;
	}
	var wg = !1;
	function xg(a) {
	  a.updateQueue = {
	    baseState: a.memoizedState,
	    firstBaseUpdate: null,
	    lastBaseUpdate: null,
	    shared: {
	      pending: null
	    },
	    effects: null
	  };
	}
	function yg(a, b) {
	  a = a.updateQueue;
	  b.updateQueue === a && (b.updateQueue = {
	    baseState: a.baseState,
	    firstBaseUpdate: a.firstBaseUpdate,
	    lastBaseUpdate: a.lastBaseUpdate,
	    shared: a.shared,
	    effects: a.effects
	  });
	}
	function zg(a, b) {
	  return {
	    eventTime: a,
	    lane: b,
	    tag: 0,
	    payload: null,
	    callback: null,
	    next: null
	  };
	}
	function Ag(a, b) {
	  a = a.updateQueue;
	  if (null !== a) {
	    a = a.shared;
	    var c = a.pending;
	    null === c ? b.next = b : (b.next = c.next, c.next = b);
	    a.pending = b;
	  }
	}
	function Bg(a, b) {
	  var c = a.updateQueue,
	    d = a.alternate;
	  if (null !== d && (d = d.updateQueue, c === d)) {
	    var e = null,
	      f = null;
	    c = c.firstBaseUpdate;
	    if (null !== c) {
	      do {
	        var g = {
	          eventTime: c.eventTime,
	          lane: c.lane,
	          tag: c.tag,
	          payload: c.payload,
	          callback: c.callback,
	          next: null
	        };
	        null === f ? e = f = g : f = f.next = g;
	        c = c.next;
	      } while (null !== c);
	      null === f ? e = f = b : f = f.next = b;
	    } else e = f = b;
	    c = {
	      baseState: d.baseState,
	      firstBaseUpdate: e,
	      lastBaseUpdate: f,
	      shared: d.shared,
	      effects: d.effects
	    };
	    a.updateQueue = c;
	    return;
	  }
	  a = c.lastBaseUpdate;
	  null === a ? c.firstBaseUpdate = b : a.next = b;
	  c.lastBaseUpdate = b;
	}
	function Cg(a, b, c, d) {
	  var e = a.updateQueue;
	  wg = !1;
	  var f = e.firstBaseUpdate,
	    g = e.lastBaseUpdate,
	    h = e.shared.pending;
	  if (null !== h) {
	    e.shared.pending = null;
	    var k = h,
	      l = k.next;
	    k.next = null;
	    null === g ? f = l : g.next = l;
	    g = k;
	    var n = a.alternate;
	    if (null !== n) {
	      n = n.updateQueue;
	      var A = n.lastBaseUpdate;
	      A !== g && (null === A ? n.firstBaseUpdate = l : A.next = l, n.lastBaseUpdate = k);
	    }
	  }
	  if (null !== f) {
	    A = e.baseState;
	    g = 0;
	    n = l = k = null;
	    do {
	      h = f.lane;
	      var p = f.eventTime;
	      if ((d & h) === h) {
	        null !== n && (n = n.next = {
	          eventTime: p,
	          lane: 0,
	          tag: f.tag,
	          payload: f.payload,
	          callback: f.callback,
	          next: null
	        });
	        a: {
	          var C = a,
	            x = f;
	          h = b;
	          p = c;
	          switch (x.tag) {
	            case 1:
	              C = x.payload;
	              if ("function" === typeof C) {
	                A = C.call(p, A, h);
	                break a;
	              }
	              A = C;
	              break a;
	            case 3:
	              C.flags = C.flags & -4097 | 64;
	            case 0:
	              C = x.payload;
	              h = "function" === typeof C ? C.call(p, A, h) : C;
	              if (null === h || void 0 === h) break a;
	              A = objectAssign({}, A, h);
	              break a;
	            case 2:
	              wg = !0;
	          }
	        }
	        null !== f.callback && (a.flags |= 32, h = e.effects, null === h ? e.effects = [f] : h.push(f));
	      } else p = {
	        eventTime: p,
	        lane: h,
	        tag: f.tag,
	        payload: f.payload,
	        callback: f.callback,
	        next: null
	      }, null === n ? (l = n = p, k = A) : n = n.next = p, g |= h;
	      f = f.next;
	      if (null === f) if (h = e.shared.pending, null === h) break;else f = h.next, h.next = null, e.lastBaseUpdate = h, e.shared.pending = null;
	    } while (1);
	    null === n && (k = A);
	    e.baseState = k;
	    e.firstBaseUpdate = l;
	    e.lastBaseUpdate = n;
	    Dg |= g;
	    a.lanes = g;
	    a.memoizedState = A;
	  }
	}
	function Eg(a, b, c) {
	  a = b.effects;
	  b.effects = null;
	  if (null !== a) for (b = 0; b < a.length; b++) {
	    var d = a[b],
	      e = d.callback;
	    if (null !== e) {
	      d.callback = null;
	      d = c;
	      if ("function" !== typeof e) throw Error(y$2(191, e));
	      e.call(d);
	    }
	  }
	}
	var Fg = new react.Component().refs;
	function Gg(a, b, c, d) {
	  b = a.memoizedState;
	  c = c(d, b);
	  c = null === c || void 0 === c ? b : objectAssign({}, b, c);
	  a.memoizedState = c;
	  0 === a.lanes && (a.updateQueue.baseState = c);
	}
	var Kg = {
	  isMounted: function (a) {
	    return (a = a._reactInternals) ? Zb(a) === a : !1;
	  },
	  enqueueSetState: function (a, b, c) {
	    a = a._reactInternals;
	    var d = Hg(),
	      e = Ig(a),
	      f = zg(d, e);
	    f.payload = b;
	    void 0 !== c && null !== c && (f.callback = c);
	    Ag(a, f);
	    Jg(a, e, d);
	  },
	  enqueueReplaceState: function (a, b, c) {
	    a = a._reactInternals;
	    var d = Hg(),
	      e = Ig(a),
	      f = zg(d, e);
	    f.tag = 1;
	    f.payload = b;
	    void 0 !== c && null !== c && (f.callback = c);
	    Ag(a, f);
	    Jg(a, e, d);
	  },
	  enqueueForceUpdate: function (a, b) {
	    a = a._reactInternals;
	    var c = Hg(),
	      d = Ig(a),
	      e = zg(c, d);
	    e.tag = 2;
	    void 0 !== b && null !== b && (e.callback = b);
	    Ag(a, e);
	    Jg(a, d, c);
	  }
	};
	function Lg(a, b, c, d, e, f, g) {
	  a = a.stateNode;
	  return "function" === typeof a.shouldComponentUpdate ? a.shouldComponentUpdate(d, f, g) : b.prototype && b.prototype.isPureReactComponent ? !Je(c, d) || !Je(e, f) : !0;
	}
	function Mg(a, b, c) {
	  var d = !1,
	    e = Cf;
	  var f = b.contextType;
	  "object" === typeof f && null !== f ? f = vg(f) : (e = Ff(b) ? Df : M$1.current, d = b.contextTypes, f = (d = null !== d && void 0 !== d) ? Ef(a, e) : Cf);
	  b = new b(c, f);
	  a.memoizedState = null !== b.state && void 0 !== b.state ? b.state : null;
	  b.updater = Kg;
	  a.stateNode = b;
	  b._reactInternals = a;
	  d && (a = a.stateNode, a.__reactInternalMemoizedUnmaskedChildContext = e, a.__reactInternalMemoizedMaskedChildContext = f);
	  return b;
	}
	function Ng(a, b, c, d) {
	  a = b.state;
	  "function" === typeof b.componentWillReceiveProps && b.componentWillReceiveProps(c, d);
	  "function" === typeof b.UNSAFE_componentWillReceiveProps && b.UNSAFE_componentWillReceiveProps(c, d);
	  b.state !== a && Kg.enqueueReplaceState(b, b.state, null);
	}
	function Og(a, b, c, d) {
	  var e = a.stateNode;
	  e.props = c;
	  e.state = a.memoizedState;
	  e.refs = Fg;
	  xg(a);
	  var f = b.contextType;
	  "object" === typeof f && null !== f ? e.context = vg(f) : (f = Ff(b) ? Df : M$1.current, e.context = Ef(a, f));
	  Cg(a, c, e, d);
	  e.state = a.memoizedState;
	  f = b.getDerivedStateFromProps;
	  "function" === typeof f && (Gg(a, b, f, c), e.state = a.memoizedState);
	  "function" === typeof b.getDerivedStateFromProps || "function" === typeof e.getSnapshotBeforeUpdate || "function" !== typeof e.UNSAFE_componentWillMount && "function" !== typeof e.componentWillMount || (b = e.state, "function" === typeof e.componentWillMount && e.componentWillMount(), "function" === typeof e.UNSAFE_componentWillMount && e.UNSAFE_componentWillMount(), b !== e.state && Kg.enqueueReplaceState(e, e.state, null), Cg(a, c, e, d), e.state = a.memoizedState);
	  "function" === typeof e.componentDidMount && (a.flags |= 4);
	}
	var Pg = Array.isArray;
	function Qg(a, b, c) {
	  a = c.ref;
	  if (null !== a && "function" !== typeof a && "object" !== typeof a) {
	    if (c._owner) {
	      c = c._owner;
	      if (c) {
	        if (1 !== c.tag) throw Error(y$2(309));
	        var d = c.stateNode;
	      }
	      if (!d) throw Error(y$2(147, a));
	      var e = "" + a;
	      if (null !== b && null !== b.ref && "function" === typeof b.ref && b.ref._stringRef === e) return b.ref;
	      b = function (a) {
	        var b = d.refs;
	        b === Fg && (b = d.refs = {});
	        null === a ? delete b[e] : b[e] = a;
	      };
	      b._stringRef = e;
	      return b;
	    }
	    if ("string" !== typeof a) throw Error(y$2(284));
	    if (!c._owner) throw Error(y$2(290, a));
	  }
	  return a;
	}
	function Rg(a, b) {
	  if ("textarea" !== a.type) throw Error(y$2(31, "[object Object]" === Object.prototype.toString.call(b) ? "object with keys {" + Object.keys(b).join(", ") + "}" : b));
	}
	function Sg(a) {
	  function b(b, c) {
	    if (a) {
	      var d = b.lastEffect;
	      null !== d ? (d.nextEffect = c, b.lastEffect = c) : b.firstEffect = b.lastEffect = c;
	      c.nextEffect = null;
	      c.flags = 8;
	    }
	  }
	  function c(c, d) {
	    if (!a) return null;
	    for (; null !== d;) b(c, d), d = d.sibling;
	    return null;
	  }
	  function d(a, b) {
	    for (a = new Map(); null !== b;) null !== b.key ? a.set(b.key, b) : a.set(b.index, b), b = b.sibling;
	    return a;
	  }
	  function e(a, b) {
	    a = Tg(a, b);
	    a.index = 0;
	    a.sibling = null;
	    return a;
	  }
	  function f(b, c, d) {
	    b.index = d;
	    if (!a) return c;
	    d = b.alternate;
	    if (null !== d) return d = d.index, d < c ? (b.flags = 2, c) : d;
	    b.flags = 2;
	    return c;
	  }
	  function g(b) {
	    a && null === b.alternate && (b.flags = 2);
	    return b;
	  }
	  function h(a, b, c, d) {
	    if (null === b || 6 !== b.tag) return b = Ug(c, a.mode, d), b.return = a, b;
	    b = e(b, c);
	    b.return = a;
	    return b;
	  }
	  function k(a, b, c, d) {
	    if (null !== b && b.elementType === c.type) return d = e(b, c.props), d.ref = Qg(a, b, c), d.return = a, d;
	    d = Vg(c.type, c.key, c.props, null, a.mode, d);
	    d.ref = Qg(a, b, c);
	    d.return = a;
	    return d;
	  }
	  function l(a, b, c, d) {
	    if (null === b || 4 !== b.tag || b.stateNode.containerInfo !== c.containerInfo || b.stateNode.implementation !== c.implementation) return b = Wg(c, a.mode, d), b.return = a, b;
	    b = e(b, c.children || []);
	    b.return = a;
	    return b;
	  }
	  function n(a, b, c, d, f) {
	    if (null === b || 7 !== b.tag) return b = Xg(c, a.mode, d, f), b.return = a, b;
	    b = e(b, c);
	    b.return = a;
	    return b;
	  }
	  function A(a, b, c) {
	    if ("string" === typeof b || "number" === typeof b) return b = Ug("" + b, a.mode, c), b.return = a, b;
	    if ("object" === typeof b && null !== b) {
	      switch (b.$$typeof) {
	        case sa:
	          return c = Vg(b.type, b.key, b.props, null, a.mode, c), c.ref = Qg(a, null, b), c.return = a, c;
	        case ta:
	          return b = Wg(b, a.mode, c), b.return = a, b;
	      }
	      if (Pg(b) || La(b)) return b = Xg(b, a.mode, c, null), b.return = a, b;
	      Rg(a, b);
	    }
	    return null;
	  }
	  function p(a, b, c, d) {
	    var e = null !== b ? b.key : null;
	    if ("string" === typeof c || "number" === typeof c) return null !== e ? null : h(a, b, "" + c, d);
	    if ("object" === typeof c && null !== c) {
	      switch (c.$$typeof) {
	        case sa:
	          return c.key === e ? c.type === ua ? n(a, b, c.props.children, d, e) : k(a, b, c, d) : null;
	        case ta:
	          return c.key === e ? l(a, b, c, d) : null;
	      }
	      if (Pg(c) || La(c)) return null !== e ? null : n(a, b, c, d, null);
	      Rg(a, c);
	    }
	    return null;
	  }
	  function C(a, b, c, d, e) {
	    if ("string" === typeof d || "number" === typeof d) return a = a.get(c) || null, h(b, a, "" + d, e);
	    if ("object" === typeof d && null !== d) {
	      switch (d.$$typeof) {
	        case sa:
	          return a = a.get(null === d.key ? c : d.key) || null, d.type === ua ? n(b, a, d.props.children, e, d.key) : k(b, a, d, e);
	        case ta:
	          return a = a.get(null === d.key ? c : d.key) || null, l(b, a, d, e);
	      }
	      if (Pg(d) || La(d)) return a = a.get(c) || null, n(b, a, d, e, null);
	      Rg(b, d);
	    }
	    return null;
	  }
	  function x(e, g, h, k) {
	    for (var l = null, t = null, u = g, z = g = 0, q = null; null !== u && z < h.length; z++) {
	      u.index > z ? (q = u, u = null) : q = u.sibling;
	      var n = p(e, u, h[z], k);
	      if (null === n) {
	        null === u && (u = q);
	        break;
	      }
	      a && u && null === n.alternate && b(e, u);
	      g = f(n, g, z);
	      null === t ? l = n : t.sibling = n;
	      t = n;
	      u = q;
	    }
	    if (z === h.length) return c(e, u), l;
	    if (null === u) {
	      for (; z < h.length; z++) u = A(e, h[z], k), null !== u && (g = f(u, g, z), null === t ? l = u : t.sibling = u, t = u);
	      return l;
	    }
	    for (u = d(e, u); z < h.length; z++) q = C(u, e, z, h[z], k), null !== q && (a && null !== q.alternate && u.delete(null === q.key ? z : q.key), g = f(q, g, z), null === t ? l = q : t.sibling = q, t = q);
	    a && u.forEach(function (a) {
	      return b(e, a);
	    });
	    return l;
	  }
	  function w(e, g, h, k) {
	    var l = La(h);
	    if ("function" !== typeof l) throw Error(y$2(150));
	    h = l.call(h);
	    if (null == h) throw Error(y$2(151));
	    for (var t = l = null, u = g, z = g = 0, q = null, n = h.next(); null !== u && !n.done; z++, n = h.next()) {
	      u.index > z ? (q = u, u = null) : q = u.sibling;
	      var w = p(e, u, n.value, k);
	      if (null === w) {
	        null === u && (u = q);
	        break;
	      }
	      a && u && null === w.alternate && b(e, u);
	      g = f(w, g, z);
	      null === t ? l = w : t.sibling = w;
	      t = w;
	      u = q;
	    }
	    if (n.done) return c(e, u), l;
	    if (null === u) {
	      for (; !n.done; z++, n = h.next()) n = A(e, n.value, k), null !== n && (g = f(n, g, z), null === t ? l = n : t.sibling = n, t = n);
	      return l;
	    }
	    for (u = d(e, u); !n.done; z++, n = h.next()) n = C(u, e, z, n.value, k), null !== n && (a && null !== n.alternate && u.delete(null === n.key ? z : n.key), g = f(n, g, z), null === t ? l = n : t.sibling = n, t = n);
	    a && u.forEach(function (a) {
	      return b(e, a);
	    });
	    return l;
	  }
	  return function (a, d, f, h) {
	    var k = "object" === typeof f && null !== f && f.type === ua && null === f.key;
	    k && (f = f.props.children);
	    var l = "object" === typeof f && null !== f;
	    if (l) switch (f.$$typeof) {
	      case sa:
	        a: {
	          l = f.key;
	          for (k = d; null !== k;) {
	            if (k.key === l) {
	              switch (k.tag) {
	                case 7:
	                  if (f.type === ua) {
	                    c(a, k.sibling);
	                    d = e(k, f.props.children);
	                    d.return = a;
	                    a = d;
	                    break a;
	                  }
	                  break;
	                default:
	                  if (k.elementType === f.type) {
	                    c(a, k.sibling);
	                    d = e(k, f.props);
	                    d.ref = Qg(a, k, f);
	                    d.return = a;
	                    a = d;
	                    break a;
	                  }
	              }
	              c(a, k);
	              break;
	            } else b(a, k);
	            k = k.sibling;
	          }
	          f.type === ua ? (d = Xg(f.props.children, a.mode, h, f.key), d.return = a, a = d) : (h = Vg(f.type, f.key, f.props, null, a.mode, h), h.ref = Qg(a, d, f), h.return = a, a = h);
	        }
	        return g(a);
	      case ta:
	        a: {
	          for (k = f.key; null !== d;) {
	            if (d.key === k) {
	              if (4 === d.tag && d.stateNode.containerInfo === f.containerInfo && d.stateNode.implementation === f.implementation) {
	                c(a, d.sibling);
	                d = e(d, f.children || []);
	                d.return = a;
	                a = d;
	                break a;
	              } else {
	                c(a, d);
	                break;
	              }
	            } else b(a, d);
	            d = d.sibling;
	          }
	          d = Wg(f, a.mode, h);
	          d.return = a;
	          a = d;
	        }
	        return g(a);
	    }
	    if ("string" === typeof f || "number" === typeof f) return f = "" + f, null !== d && 6 === d.tag ? (c(a, d.sibling), d = e(d, f), d.return = a, a = d) : (c(a, d), d = Ug(f, a.mode, h), d.return = a, a = d), g(a);
	    if (Pg(f)) return x(a, d, f, h);
	    if (La(f)) return w(a, d, f, h);
	    l && Rg(a, f);
	    if ("undefined" === typeof f && !k) switch (a.tag) {
	      case 1:
	      case 22:
	      case 0:
	      case 11:
	      case 15:
	        throw Error(y$2(152, Ra(a.type) || "Component"));
	    }
	    return c(a, d);
	  };
	}
	var Yg = Sg(!0),
	  Zg = Sg(!1),
	  $g = {},
	  ah = Bf($g),
	  bh = Bf($g),
	  ch = Bf($g);
	function dh(a) {
	  if (a === $g) throw Error(y$2(174));
	  return a;
	}
	function eh(a, b) {
	  I$1(ch, b);
	  I$1(bh, a);
	  I$1(ah, $g);
	  a = b.nodeType;
	  switch (a) {
	    case 9:
	    case 11:
	      b = (b = b.documentElement) ? b.namespaceURI : mb(null, "");
	      break;
	    default:
	      a = 8 === a ? b.parentNode : b, b = a.namespaceURI || null, a = a.tagName, b = mb(b, a);
	  }
	  H$1(ah);
	  I$1(ah, b);
	}
	function fh() {
	  H$1(ah);
	  H$1(bh);
	  H$1(ch);
	}
	function gh(a) {
	  dh(ch.current);
	  var b = dh(ah.current);
	  var c = mb(b, a.type);
	  b !== c && (I$1(bh, a), I$1(ah, c));
	}
	function hh(a) {
	  bh.current === a && (H$1(ah), H$1(bh));
	}
	var P$1 = Bf(0);
	function ih(a) {
	  for (var b = a; null !== b;) {
	    if (13 === b.tag) {
	      var c = b.memoizedState;
	      if (null !== c && (c = c.dehydrated, null === c || "$?" === c.data || "$!" === c.data)) return b;
	    } else if (19 === b.tag && void 0 !== b.memoizedProps.revealOrder) {
	      if (0 !== (b.flags & 64)) return b;
	    } else if (null !== b.child) {
	      b.child.return = b;
	      b = b.child;
	      continue;
	    }
	    if (b === a) break;
	    for (; null === b.sibling;) {
	      if (null === b.return || b.return === a) return null;
	      b = b.return;
	    }
	    b.sibling.return = b.return;
	    b = b.sibling;
	  }
	  return null;
	}
	var jh = null,
	  kh = null,
	  lh = !1;
	function mh(a, b) {
	  var c = nh(5, null, null, 0);
	  c.elementType = "DELETED";
	  c.type = "DELETED";
	  c.stateNode = b;
	  c.return = a;
	  c.flags = 8;
	  null !== a.lastEffect ? (a.lastEffect.nextEffect = c, a.lastEffect = c) : a.firstEffect = a.lastEffect = c;
	}
	function oh(a, b) {
	  switch (a.tag) {
	    case 5:
	      var c = a.type;
	      b = 1 !== b.nodeType || c.toLowerCase() !== b.nodeName.toLowerCase() ? null : b;
	      return null !== b ? (a.stateNode = b, !0) : !1;
	    case 6:
	      return b = "" === a.pendingProps || 3 !== b.nodeType ? null : b, null !== b ? (a.stateNode = b, !0) : !1;
	    case 13:
	      return !1;
	    default:
	      return !1;
	  }
	}
	function ph(a) {
	  if (lh) {
	    var b = kh;
	    if (b) {
	      var c = b;
	      if (!oh(a, b)) {
	        b = rf(c.nextSibling);
	        if (!b || !oh(a, b)) {
	          a.flags = a.flags & -1025 | 2;
	          lh = !1;
	          jh = a;
	          return;
	        }
	        mh(jh, c);
	      }
	      jh = a;
	      kh = rf(b.firstChild);
	    } else a.flags = a.flags & -1025 | 2, lh = !1, jh = a;
	  }
	}
	function qh(a) {
	  for (a = a.return; null !== a && 5 !== a.tag && 3 !== a.tag && 13 !== a.tag;) a = a.return;
	  jh = a;
	}
	function rh(a) {
	  if (a !== jh) return !1;
	  if (!lh) return qh(a), lh = !0, !1;
	  var b = a.type;
	  if (5 !== a.tag || "head" !== b && "body" !== b && !nf(b, a.memoizedProps)) for (b = kh; b;) mh(a, b), b = rf(b.nextSibling);
	  qh(a);
	  if (13 === a.tag) {
	    a = a.memoizedState;
	    a = null !== a ? a.dehydrated : null;
	    if (!a) throw Error(y$2(317));
	    a: {
	      a = a.nextSibling;
	      for (b = 0; a;) {
	        if (8 === a.nodeType) {
	          var c = a.data;
	          if ("/$" === c) {
	            if (0 === b) {
	              kh = rf(a.nextSibling);
	              break a;
	            }
	            b--;
	          } else "$" !== c && "$!" !== c && "$?" !== c || b++;
	        }
	        a = a.nextSibling;
	      }
	      kh = null;
	    }
	  } else kh = jh ? rf(a.stateNode.nextSibling) : null;
	  return !0;
	}
	function sh() {
	  kh = jh = null;
	  lh = !1;
	}
	var th = [];
	function uh() {
	  for (var a = 0; a < th.length; a++) th[a]._workInProgressVersionPrimary = null;
	  th.length = 0;
	}
	var vh = ra.ReactCurrentDispatcher,
	  wh = ra.ReactCurrentBatchConfig,
	  xh = 0,
	  R$1 = null,
	  S$1 = null,
	  T$1 = null,
	  yh = !1,
	  zh = !1;
	function Ah() {
	  throw Error(y$2(321));
	}
	function Bh(a, b) {
	  if (null === b) return !1;
	  for (var c = 0; c < b.length && c < a.length; c++) if (!He(a[c], b[c])) return !1;
	  return !0;
	}
	function Ch(a, b, c, d, e, f) {
	  xh = f;
	  R$1 = b;
	  b.memoizedState = null;
	  b.updateQueue = null;
	  b.lanes = 0;
	  vh.current = null === a || null === a.memoizedState ? Dh : Eh;
	  a = c(d, e);
	  if (zh) {
	    f = 0;
	    do {
	      zh = !1;
	      if (!(25 > f)) throw Error(y$2(301));
	      f += 1;
	      T$1 = S$1 = null;
	      b.updateQueue = null;
	      vh.current = Fh;
	      a = c(d, e);
	    } while (zh);
	  }
	  vh.current = Gh;
	  b = null !== S$1 && null !== S$1.next;
	  xh = 0;
	  T$1 = S$1 = R$1 = null;
	  yh = !1;
	  if (b) throw Error(y$2(300));
	  return a;
	}
	function Hh() {
	  var a = {
	    memoizedState: null,
	    baseState: null,
	    baseQueue: null,
	    queue: null,
	    next: null
	  };
	  null === T$1 ? R$1.memoizedState = T$1 = a : T$1 = T$1.next = a;
	  return T$1;
	}
	function Ih() {
	  if (null === S$1) {
	    var a = R$1.alternate;
	    a = null !== a ? a.memoizedState : null;
	  } else a = S$1.next;
	  var b = null === T$1 ? R$1.memoizedState : T$1.next;
	  if (null !== b) T$1 = b, S$1 = a;else {
	    if (null === a) throw Error(y$2(310));
	    S$1 = a;
	    a = {
	      memoizedState: S$1.memoizedState,
	      baseState: S$1.baseState,
	      baseQueue: S$1.baseQueue,
	      queue: S$1.queue,
	      next: null
	    };
	    null === T$1 ? R$1.memoizedState = T$1 = a : T$1 = T$1.next = a;
	  }
	  return T$1;
	}
	function Jh(a, b) {
	  return "function" === typeof b ? b(a) : b;
	}
	function Kh(a) {
	  var b = Ih(),
	    c = b.queue;
	  if (null === c) throw Error(y$2(311));
	  c.lastRenderedReducer = a;
	  var d = S$1,
	    e = d.baseQueue,
	    f = c.pending;
	  if (null !== f) {
	    if (null !== e) {
	      var g = e.next;
	      e.next = f.next;
	      f.next = g;
	    }
	    d.baseQueue = e = f;
	    c.pending = null;
	  }
	  if (null !== e) {
	    e = e.next;
	    d = d.baseState;
	    var h = g = f = null,
	      k = e;
	    do {
	      var l = k.lane;
	      if ((xh & l) === l) null !== h && (h = h.next = {
	        lane: 0,
	        action: k.action,
	        eagerReducer: k.eagerReducer,
	        eagerState: k.eagerState,
	        next: null
	      }), d = k.eagerReducer === a ? k.eagerState : a(d, k.action);else {
	        var n = {
	          lane: l,
	          action: k.action,
	          eagerReducer: k.eagerReducer,
	          eagerState: k.eagerState,
	          next: null
	        };
	        null === h ? (g = h = n, f = d) : h = h.next = n;
	        R$1.lanes |= l;
	        Dg |= l;
	      }
	      k = k.next;
	    } while (null !== k && k !== e);
	    null === h ? f = d : h.next = g;
	    He(d, b.memoizedState) || (ug = !0);
	    b.memoizedState = d;
	    b.baseState = f;
	    b.baseQueue = h;
	    c.lastRenderedState = d;
	  }
	  return [b.memoizedState, c.dispatch];
	}
	function Lh(a) {
	  var b = Ih(),
	    c = b.queue;
	  if (null === c) throw Error(y$2(311));
	  c.lastRenderedReducer = a;
	  var d = c.dispatch,
	    e = c.pending,
	    f = b.memoizedState;
	  if (null !== e) {
	    c.pending = null;
	    var g = e = e.next;
	    do f = a(f, g.action), g = g.next; while (g !== e);
	    He(f, b.memoizedState) || (ug = !0);
	    b.memoizedState = f;
	    null === b.baseQueue && (b.baseState = f);
	    c.lastRenderedState = f;
	  }
	  return [f, d];
	}
	function Mh(a, b, c) {
	  var d = b._getVersion;
	  d = d(b._source);
	  var e = b._workInProgressVersionPrimary;
	  if (null !== e) a = e === d;else if (a = a.mutableReadLanes, a = (xh & a) === a) b._workInProgressVersionPrimary = d, th.push(b);
	  if (a) return c(b._source);
	  th.push(b);
	  throw Error(y$2(350));
	}
	function Nh(a, b, c, d) {
	  var e = U$1;
	  if (null === e) throw Error(y$2(349));
	  var f = b._getVersion,
	    g = f(b._source),
	    h = vh.current,
	    k = h.useState(function () {
	      return Mh(e, b, c);
	    }),
	    l = k[1],
	    n = k[0];
	  k = T$1;
	  var A = a.memoizedState,
	    p = A.refs,
	    C = p.getSnapshot,
	    x = A.source;
	  A = A.subscribe;
	  var w = R$1;
	  a.memoizedState = {
	    refs: p,
	    source: b,
	    subscribe: d
	  };
	  h.useEffect(function () {
	    p.getSnapshot = c;
	    p.setSnapshot = l;
	    var a = f(b._source);
	    if (!He(g, a)) {
	      a = c(b._source);
	      He(n, a) || (l(a), a = Ig(w), e.mutableReadLanes |= a & e.pendingLanes);
	      a = e.mutableReadLanes;
	      e.entangledLanes |= a;
	      for (var d = e.entanglements, h = a; 0 < h;) {
	        var k = 31 - Vc(h),
	          v = 1 << k;
	        d[k] |= a;
	        h &= ~v;
	      }
	    }
	  }, [c, b, d]);
	  h.useEffect(function () {
	    return d(b._source, function () {
	      var a = p.getSnapshot,
	        c = p.setSnapshot;
	      try {
	        c(a(b._source));
	        var d = Ig(w);
	        e.mutableReadLanes |= d & e.pendingLanes;
	      } catch (q) {
	        c(function () {
	          throw q;
	        });
	      }
	    });
	  }, [b, d]);
	  He(C, c) && He(x, b) && He(A, d) || (a = {
	    pending: null,
	    dispatch: null,
	    lastRenderedReducer: Jh,
	    lastRenderedState: n
	  }, a.dispatch = l = Oh.bind(null, R$1, a), k.queue = a, k.baseQueue = null, n = Mh(e, b, c), k.memoizedState = k.baseState = n);
	  return n;
	}
	function Ph(a, b, c) {
	  var d = Ih();
	  return Nh(d, a, b, c);
	}
	function Qh(a) {
	  var b = Hh();
	  "function" === typeof a && (a = a());
	  b.memoizedState = b.baseState = a;
	  a = b.queue = {
	    pending: null,
	    dispatch: null,
	    lastRenderedReducer: Jh,
	    lastRenderedState: a
	  };
	  a = a.dispatch = Oh.bind(null, R$1, a);
	  return [b.memoizedState, a];
	}
	function Rh(a, b, c, d) {
	  a = {
	    tag: a,
	    create: b,
	    destroy: c,
	    deps: d,
	    next: null
	  };
	  b = R$1.updateQueue;
	  null === b ? (b = {
	    lastEffect: null
	  }, R$1.updateQueue = b, b.lastEffect = a.next = a) : (c = b.lastEffect, null === c ? b.lastEffect = a.next = a : (d = c.next, c.next = a, a.next = d, b.lastEffect = a));
	  return a;
	}
	function Sh(a) {
	  var b = Hh();
	  a = {
	    current: a
	  };
	  return b.memoizedState = a;
	}
	function Th() {
	  return Ih().memoizedState;
	}
	function Uh(a, b, c, d) {
	  var e = Hh();
	  R$1.flags |= a;
	  e.memoizedState = Rh(1 | b, c, void 0, void 0 === d ? null : d);
	}
	function Vh(a, b, c, d) {
	  var e = Ih();
	  d = void 0 === d ? null : d;
	  var f = void 0;
	  if (null !== S$1) {
	    var g = S$1.memoizedState;
	    f = g.destroy;
	    if (null !== d && Bh(d, g.deps)) {
	      Rh(b, c, f, d);
	      return;
	    }
	  }
	  R$1.flags |= a;
	  e.memoizedState = Rh(1 | b, c, f, d);
	}
	function Wh(a, b) {
	  return Uh(516, 4, a, b);
	}
	function Xh(a, b) {
	  return Vh(516, 4, a, b);
	}
	function Yh(a, b) {
	  return Vh(4, 2, a, b);
	}
	function Zh(a, b) {
	  if ("function" === typeof b) return a = a(), b(a), function () {
	    b(null);
	  };
	  if (null !== b && void 0 !== b) return a = a(), b.current = a, function () {
	    b.current = null;
	  };
	}
	function $h(a, b, c) {
	  c = null !== c && void 0 !== c ? c.concat([a]) : null;
	  return Vh(4, 2, Zh.bind(null, b, a), c);
	}
	function ai() {}
	function bi(a, b) {
	  var c = Ih();
	  b = void 0 === b ? null : b;
	  var d = c.memoizedState;
	  if (null !== d && null !== b && Bh(b, d[1])) return d[0];
	  c.memoizedState = [a, b];
	  return a;
	}
	function ci(a, b) {
	  var c = Ih();
	  b = void 0 === b ? null : b;
	  var d = c.memoizedState;
	  if (null !== d && null !== b && Bh(b, d[1])) return d[0];
	  a = a();
	  c.memoizedState = [a, b];
	  return a;
	}
	function di(a, b) {
	  var c = eg();
	  gg(98 > c ? 98 : c, function () {
	    a(!0);
	  });
	  gg(97 < c ? 97 : c, function () {
	    var c = wh.transition;
	    wh.transition = 1;
	    try {
	      a(!1), b();
	    } finally {
	      wh.transition = c;
	    }
	  });
	}
	function Oh(a, b, c) {
	  var d = Hg(),
	    e = Ig(a),
	    f = {
	      lane: e,
	      action: c,
	      eagerReducer: null,
	      eagerState: null,
	      next: null
	    },
	    g = b.pending;
	  null === g ? f.next = f : (f.next = g.next, g.next = f);
	  b.pending = f;
	  g = a.alternate;
	  if (a === R$1 || null !== g && g === R$1) zh = yh = !0;else {
	    if (0 === a.lanes && (null === g || 0 === g.lanes) && (g = b.lastRenderedReducer, null !== g)) try {
	      var h = b.lastRenderedState,
	        k = g(h, c);
	      f.eagerReducer = g;
	      f.eagerState = k;
	      if (He(k, h)) return;
	    } catch (l) {} finally {}
	    Jg(a, e, d);
	  }
	}
	var Gh = {
	    readContext: vg,
	    useCallback: Ah,
	    useContext: Ah,
	    useEffect: Ah,
	    useImperativeHandle: Ah,
	    useLayoutEffect: Ah,
	    useMemo: Ah,
	    useReducer: Ah,
	    useRef: Ah,
	    useState: Ah,
	    useDebugValue: Ah,
	    useDeferredValue: Ah,
	    useTransition: Ah,
	    useMutableSource: Ah,
	    useOpaqueIdentifier: Ah,
	    unstable_isNewReconciler: !1
	  },
	  Dh = {
	    readContext: vg,
	    useCallback: function (a, b) {
	      Hh().memoizedState = [a, void 0 === b ? null : b];
	      return a;
	    },
	    useContext: vg,
	    useEffect: Wh,
	    useImperativeHandle: function (a, b, c) {
	      c = null !== c && void 0 !== c ? c.concat([a]) : null;
	      return Uh(4, 2, Zh.bind(null, b, a), c);
	    },
	    useLayoutEffect: function (a, b) {
	      return Uh(4, 2, a, b);
	    },
	    useMemo: function (a, b) {
	      var c = Hh();
	      b = void 0 === b ? null : b;
	      a = a();
	      c.memoizedState = [a, b];
	      return a;
	    },
	    useReducer: function (a, b, c) {
	      var d = Hh();
	      b = void 0 !== c ? c(b) : b;
	      d.memoizedState = d.baseState = b;
	      a = d.queue = {
	        pending: null,
	        dispatch: null,
	        lastRenderedReducer: a,
	        lastRenderedState: b
	      };
	      a = a.dispatch = Oh.bind(null, R$1, a);
	      return [d.memoizedState, a];
	    },
	    useRef: Sh,
	    useState: Qh,
	    useDebugValue: ai,
	    useDeferredValue: function (a) {
	      var b = Qh(a),
	        c = b[0],
	        d = b[1];
	      Wh(function () {
	        var b = wh.transition;
	        wh.transition = 1;
	        try {
	          d(a);
	        } finally {
	          wh.transition = b;
	        }
	      }, [a]);
	      return c;
	    },
	    useTransition: function () {
	      var a = Qh(!1),
	        b = a[0];
	      a = di.bind(null, a[1]);
	      Sh(a);
	      return [a, b];
	    },
	    useMutableSource: function (a, b, c) {
	      var d = Hh();
	      d.memoizedState = {
	        refs: {
	          getSnapshot: b,
	          setSnapshot: null
	        },
	        source: a,
	        subscribe: c
	      };
	      return Nh(d, a, b, c);
	    },
	    useOpaqueIdentifier: function () {
	      if (lh) {
	        var a = !1,
	          b = uf(function () {
	            a || (a = !0, c("r:" + (tf++).toString(36)));
	            throw Error(y$2(355));
	          }),
	          c = Qh(b)[1];
	        0 === (R$1.mode & 2) && (R$1.flags |= 516, Rh(5, function () {
	          c("r:" + (tf++).toString(36));
	        }, void 0, null));
	        return b;
	      }
	      b = "r:" + (tf++).toString(36);
	      Qh(b);
	      return b;
	    },
	    unstable_isNewReconciler: !1
	  },
	  Eh = {
	    readContext: vg,
	    useCallback: bi,
	    useContext: vg,
	    useEffect: Xh,
	    useImperativeHandle: $h,
	    useLayoutEffect: Yh,
	    useMemo: ci,
	    useReducer: Kh,
	    useRef: Th,
	    useState: function () {
	      return Kh(Jh);
	    },
	    useDebugValue: ai,
	    useDeferredValue: function (a) {
	      var b = Kh(Jh),
	        c = b[0],
	        d = b[1];
	      Xh(function () {
	        var b = wh.transition;
	        wh.transition = 1;
	        try {
	          d(a);
	        } finally {
	          wh.transition = b;
	        }
	      }, [a]);
	      return c;
	    },
	    useTransition: function () {
	      var a = Kh(Jh)[0];
	      return [Th().current, a];
	    },
	    useMutableSource: Ph,
	    useOpaqueIdentifier: function () {
	      return Kh(Jh)[0];
	    },
	    unstable_isNewReconciler: !1
	  },
	  Fh = {
	    readContext: vg,
	    useCallback: bi,
	    useContext: vg,
	    useEffect: Xh,
	    useImperativeHandle: $h,
	    useLayoutEffect: Yh,
	    useMemo: ci,
	    useReducer: Lh,
	    useRef: Th,
	    useState: function () {
	      return Lh(Jh);
	    },
	    useDebugValue: ai,
	    useDeferredValue: function (a) {
	      var b = Lh(Jh),
	        c = b[0],
	        d = b[1];
	      Xh(function () {
	        var b = wh.transition;
	        wh.transition = 1;
	        try {
	          d(a);
	        } finally {
	          wh.transition = b;
	        }
	      }, [a]);
	      return c;
	    },
	    useTransition: function () {
	      var a = Lh(Jh)[0];
	      return [Th().current, a];
	    },
	    useMutableSource: Ph,
	    useOpaqueIdentifier: function () {
	      return Lh(Jh)[0];
	    },
	    unstable_isNewReconciler: !1
	  },
	  ei = ra.ReactCurrentOwner,
	  ug = !1;
	function fi(a, b, c, d) {
	  b.child = null === a ? Zg(b, null, c, d) : Yg(b, a.child, c, d);
	}
	function gi(a, b, c, d, e) {
	  c = c.render;
	  var f = b.ref;
	  tg(b, e);
	  d = Ch(a, b, c, d, f, e);
	  if (null !== a && !ug) return b.updateQueue = a.updateQueue, b.flags &= -517, a.lanes &= ~e, hi(a, b, e);
	  b.flags |= 1;
	  fi(a, b, d, e);
	  return b.child;
	}
	function ii(a, b, c, d, e, f) {
	  if (null === a) {
	    var g = c.type;
	    if ("function" === typeof g && !ji(g) && void 0 === g.defaultProps && null === c.compare && void 0 === c.defaultProps) return b.tag = 15, b.type = g, ki(a, b, g, d, e, f);
	    a = Vg(c.type, null, d, b, b.mode, f);
	    a.ref = b.ref;
	    a.return = b;
	    return b.child = a;
	  }
	  g = a.child;
	  if (0 === (e & f) && (e = g.memoizedProps, c = c.compare, c = null !== c ? c : Je, c(e, d) && a.ref === b.ref)) return hi(a, b, f);
	  b.flags |= 1;
	  a = Tg(g, d);
	  a.ref = b.ref;
	  a.return = b;
	  return b.child = a;
	}
	function ki(a, b, c, d, e, f) {
	  if (null !== a && Je(a.memoizedProps, d) && a.ref === b.ref) if (ug = !1, 0 !== (f & e)) 0 !== (a.flags & 16384) && (ug = !0);else return b.lanes = a.lanes, hi(a, b, f);
	  return li(a, b, c, d, f);
	}
	function mi(a, b, c) {
	  var d = b.pendingProps,
	    e = d.children,
	    f = null !== a ? a.memoizedState : null;
	  if ("hidden" === d.mode || "unstable-defer-without-hiding" === d.mode) {
	    if (0 === (b.mode & 4)) b.memoizedState = {
	      baseLanes: 0
	    }, ni(b, c);else if (0 !== (c & 1073741824)) b.memoizedState = {
	      baseLanes: 0
	    }, ni(b, null !== f ? f.baseLanes : c);else return a = null !== f ? f.baseLanes | c : c, b.lanes = b.childLanes = 1073741824, b.memoizedState = {
	      baseLanes: a
	    }, ni(b, a), null;
	  } else null !== f ? (d = f.baseLanes | c, b.memoizedState = null) : d = c, ni(b, d);
	  fi(a, b, e, c);
	  return b.child;
	}
	function oi(a, b) {
	  var c = b.ref;
	  if (null === a && null !== c || null !== a && a.ref !== c) b.flags |= 128;
	}
	function li(a, b, c, d, e) {
	  var f = Ff(c) ? Df : M$1.current;
	  f = Ef(b, f);
	  tg(b, e);
	  c = Ch(a, b, c, d, f, e);
	  if (null !== a && !ug) return b.updateQueue = a.updateQueue, b.flags &= -517, a.lanes &= ~e, hi(a, b, e);
	  b.flags |= 1;
	  fi(a, b, c, e);
	  return b.child;
	}
	function pi(a, b, c, d, e) {
	  if (Ff(c)) {
	    var f = !0;
	    Jf(b);
	  } else f = !1;
	  tg(b, e);
	  if (null === b.stateNode) null !== a && (a.alternate = null, b.alternate = null, b.flags |= 2), Mg(b, c, d), Og(b, c, d, e), d = !0;else if (null === a) {
	    var g = b.stateNode,
	      h = b.memoizedProps;
	    g.props = h;
	    var k = g.context,
	      l = c.contextType;
	    "object" === typeof l && null !== l ? l = vg(l) : (l = Ff(c) ? Df : M$1.current, l = Ef(b, l));
	    var n = c.getDerivedStateFromProps,
	      A = "function" === typeof n || "function" === typeof g.getSnapshotBeforeUpdate;
	    A || "function" !== typeof g.UNSAFE_componentWillReceiveProps && "function" !== typeof g.componentWillReceiveProps || (h !== d || k !== l) && Ng(b, g, d, l);
	    wg = !1;
	    var p = b.memoizedState;
	    g.state = p;
	    Cg(b, d, g, e);
	    k = b.memoizedState;
	    h !== d || p !== k || N$1.current || wg ? ("function" === typeof n && (Gg(b, c, n, d), k = b.memoizedState), (h = wg || Lg(b, c, h, d, p, k, l)) ? (A || "function" !== typeof g.UNSAFE_componentWillMount && "function" !== typeof g.componentWillMount || ("function" === typeof g.componentWillMount && g.componentWillMount(), "function" === typeof g.UNSAFE_componentWillMount && g.UNSAFE_componentWillMount()), "function" === typeof g.componentDidMount && (b.flags |= 4)) : ("function" === typeof g.componentDidMount && (b.flags |= 4), b.memoizedProps = d, b.memoizedState = k), g.props = d, g.state = k, g.context = l, d = h) : ("function" === typeof g.componentDidMount && (b.flags |= 4), d = !1);
	  } else {
	    g = b.stateNode;
	    yg(a, b);
	    h = b.memoizedProps;
	    l = b.type === b.elementType ? h : lg(b.type, h);
	    g.props = l;
	    A = b.pendingProps;
	    p = g.context;
	    k = c.contextType;
	    "object" === typeof k && null !== k ? k = vg(k) : (k = Ff(c) ? Df : M$1.current, k = Ef(b, k));
	    var C = c.getDerivedStateFromProps;
	    (n = "function" === typeof C || "function" === typeof g.getSnapshotBeforeUpdate) || "function" !== typeof g.UNSAFE_componentWillReceiveProps && "function" !== typeof g.componentWillReceiveProps || (h !== A || p !== k) && Ng(b, g, d, k);
	    wg = !1;
	    p = b.memoizedState;
	    g.state = p;
	    Cg(b, d, g, e);
	    var x = b.memoizedState;
	    h !== A || p !== x || N$1.current || wg ? ("function" === typeof C && (Gg(b, c, C, d), x = b.memoizedState), (l = wg || Lg(b, c, l, d, p, x, k)) ? (n || "function" !== typeof g.UNSAFE_componentWillUpdate && "function" !== typeof g.componentWillUpdate || ("function" === typeof g.componentWillUpdate && g.componentWillUpdate(d, x, k), "function" === typeof g.UNSAFE_componentWillUpdate && g.UNSAFE_componentWillUpdate(d, x, k)), "function" === typeof g.componentDidUpdate && (b.flags |= 4), "function" === typeof g.getSnapshotBeforeUpdate && (b.flags |= 256)) : ("function" !== typeof g.componentDidUpdate || h === a.memoizedProps && p === a.memoizedState || (b.flags |= 4), "function" !== typeof g.getSnapshotBeforeUpdate || h === a.memoizedProps && p === a.memoizedState || (b.flags |= 256), b.memoizedProps = d, b.memoizedState = x), g.props = d, g.state = x, g.context = k, d = l) : ("function" !== typeof g.componentDidUpdate || h === a.memoizedProps && p === a.memoizedState || (b.flags |= 4), "function" !== typeof g.getSnapshotBeforeUpdate || h === a.memoizedProps && p === a.memoizedState || (b.flags |= 256), d = !1);
	  }
	  return qi(a, b, c, d, f, e);
	}
	function qi(a, b, c, d, e, f) {
	  oi(a, b);
	  var g = 0 !== (b.flags & 64);
	  if (!d && !g) return e && Kf(b, c, !1), hi(a, b, f);
	  d = b.stateNode;
	  ei.current = b;
	  var h = g && "function" !== typeof c.getDerivedStateFromError ? null : d.render();
	  b.flags |= 1;
	  null !== a && g ? (b.child = Yg(b, a.child, null, f), b.child = Yg(b, null, h, f)) : fi(a, b, h, f);
	  b.memoizedState = d.state;
	  e && Kf(b, c, !0);
	  return b.child;
	}
	function ri(a) {
	  var b = a.stateNode;
	  b.pendingContext ? Hf(a, b.pendingContext, b.pendingContext !== b.context) : b.context && Hf(a, b.context, !1);
	  eh(a, b.containerInfo);
	}
	var si = {
	  dehydrated: null,
	  retryLane: 0
	};
	function ti(a, b, c) {
	  var d = b.pendingProps,
	    e = P$1.current,
	    f = !1,
	    g;
	  (g = 0 !== (b.flags & 64)) || (g = null !== a && null === a.memoizedState ? !1 : 0 !== (e & 2));
	  g ? (f = !0, b.flags &= -65) : null !== a && null === a.memoizedState || void 0 === d.fallback || !0 === d.unstable_avoidThisFallback || (e |= 1);
	  I$1(P$1, e & 1);
	  if (null === a) {
	    void 0 !== d.fallback && ph(b);
	    a = d.children;
	    e = d.fallback;
	    if (f) return a = ui(b, a, e, c), b.child.memoizedState = {
	      baseLanes: c
	    }, b.memoizedState = si, a;
	    if ("number" === typeof d.unstable_expectedLoadTime) return a = ui(b, a, e, c), b.child.memoizedState = {
	      baseLanes: c
	    }, b.memoizedState = si, b.lanes = 33554432, a;
	    c = vi({
	      mode: "visible",
	      children: a
	    }, b.mode, c, null);
	    c.return = b;
	    return b.child = c;
	  }
	  if (null !== a.memoizedState) {
	    if (f) return d = wi(a, b, d.children, d.fallback, c), f = b.child, e = a.child.memoizedState, f.memoizedState = null === e ? {
	      baseLanes: c
	    } : {
	      baseLanes: e.baseLanes | c
	    }, f.childLanes = a.childLanes & ~c, b.memoizedState = si, d;
	    c = xi(a, b, d.children, c);
	    b.memoizedState = null;
	    return c;
	  }
	  if (f) return d = wi(a, b, d.children, d.fallback, c), f = b.child, e = a.child.memoizedState, f.memoizedState = null === e ? {
	    baseLanes: c
	  } : {
	    baseLanes: e.baseLanes | c
	  }, f.childLanes = a.childLanes & ~c, b.memoizedState = si, d;
	  c = xi(a, b, d.children, c);
	  b.memoizedState = null;
	  return c;
	}
	function ui(a, b, c, d) {
	  var e = a.mode,
	    f = a.child;
	  b = {
	    mode: "hidden",
	    children: b
	  };
	  0 === (e & 2) && null !== f ? (f.childLanes = 0, f.pendingProps = b) : f = vi(b, e, 0, null);
	  c = Xg(c, e, d, null);
	  f.return = a;
	  c.return = a;
	  f.sibling = c;
	  a.child = f;
	  return c;
	}
	function xi(a, b, c, d) {
	  var e = a.child;
	  a = e.sibling;
	  c = Tg(e, {
	    mode: "visible",
	    children: c
	  });
	  0 === (b.mode & 2) && (c.lanes = d);
	  c.return = b;
	  c.sibling = null;
	  null !== a && (a.nextEffect = null, a.flags = 8, b.firstEffect = b.lastEffect = a);
	  return b.child = c;
	}
	function wi(a, b, c, d, e) {
	  var f = b.mode,
	    g = a.child;
	  a = g.sibling;
	  var h = {
	    mode: "hidden",
	    children: c
	  };
	  0 === (f & 2) && b.child !== g ? (c = b.child, c.childLanes = 0, c.pendingProps = h, g = c.lastEffect, null !== g ? (b.firstEffect = c.firstEffect, b.lastEffect = g, g.nextEffect = null) : b.firstEffect = b.lastEffect = null) : c = Tg(g, h);
	  null !== a ? d = Tg(a, d) : (d = Xg(d, f, e, null), d.flags |= 2);
	  d.return = b;
	  c.return = b;
	  c.sibling = d;
	  b.child = c;
	  return d;
	}
	function yi(a, b) {
	  a.lanes |= b;
	  var c = a.alternate;
	  null !== c && (c.lanes |= b);
	  sg(a.return, b);
	}
	function zi(a, b, c, d, e, f) {
	  var g = a.memoizedState;
	  null === g ? a.memoizedState = {
	    isBackwards: b,
	    rendering: null,
	    renderingStartTime: 0,
	    last: d,
	    tail: c,
	    tailMode: e,
	    lastEffect: f
	  } : (g.isBackwards = b, g.rendering = null, g.renderingStartTime = 0, g.last = d, g.tail = c, g.tailMode = e, g.lastEffect = f);
	}
	function Ai(a, b, c) {
	  var d = b.pendingProps,
	    e = d.revealOrder,
	    f = d.tail;
	  fi(a, b, d.children, c);
	  d = P$1.current;
	  if (0 !== (d & 2)) d = d & 1 | 2, b.flags |= 64;else {
	    if (null !== a && 0 !== (a.flags & 64)) a: for (a = b.child; null !== a;) {
	      if (13 === a.tag) null !== a.memoizedState && yi(a, c);else if (19 === a.tag) yi(a, c);else if (null !== a.child) {
	        a.child.return = a;
	        a = a.child;
	        continue;
	      }
	      if (a === b) break a;
	      for (; null === a.sibling;) {
	        if (null === a.return || a.return === b) break a;
	        a = a.return;
	      }
	      a.sibling.return = a.return;
	      a = a.sibling;
	    }
	    d &= 1;
	  }
	  I$1(P$1, d);
	  if (0 === (b.mode & 2)) b.memoizedState = null;else switch (e) {
	    case "forwards":
	      c = b.child;
	      for (e = null; null !== c;) a = c.alternate, null !== a && null === ih(a) && (e = c), c = c.sibling;
	      c = e;
	      null === c ? (e = b.child, b.child = null) : (e = c.sibling, c.sibling = null);
	      zi(b, !1, e, c, f, b.lastEffect);
	      break;
	    case "backwards":
	      c = null;
	      e = b.child;
	      for (b.child = null; null !== e;) {
	        a = e.alternate;
	        if (null !== a && null === ih(a)) {
	          b.child = e;
	          break;
	        }
	        a = e.sibling;
	        e.sibling = c;
	        c = e;
	        e = a;
	      }
	      zi(b, !0, c, null, f, b.lastEffect);
	      break;
	    case "together":
	      zi(b, !1, null, null, void 0, b.lastEffect);
	      break;
	    default:
	      b.memoizedState = null;
	  }
	  return b.child;
	}
	function hi(a, b, c) {
	  null !== a && (b.dependencies = a.dependencies);
	  Dg |= b.lanes;
	  if (0 !== (c & b.childLanes)) {
	    if (null !== a && b.child !== a.child) throw Error(y$2(153));
	    if (null !== b.child) {
	      a = b.child;
	      c = Tg(a, a.pendingProps);
	      b.child = c;
	      for (c.return = b; null !== a.sibling;) a = a.sibling, c = c.sibling = Tg(a, a.pendingProps), c.return = b;
	      c.sibling = null;
	    }
	    return b.child;
	  }
	  return null;
	}
	var Bi, Ci, Di, Ei;
	Bi = function (a, b) {
	  for (var c = b.child; null !== c;) {
	    if (5 === c.tag || 6 === c.tag) a.appendChild(c.stateNode);else if (4 !== c.tag && null !== c.child) {
	      c.child.return = c;
	      c = c.child;
	      continue;
	    }
	    if (c === b) break;
	    for (; null === c.sibling;) {
	      if (null === c.return || c.return === b) return;
	      c = c.return;
	    }
	    c.sibling.return = c.return;
	    c = c.sibling;
	  }
	};
	Ci = function () {};
	Di = function (a, b, c, d) {
	  var e = a.memoizedProps;
	  if (e !== d) {
	    a = b.stateNode;
	    dh(ah.current);
	    var f = null;
	    switch (c) {
	      case "input":
	        e = Ya(a, e);
	        d = Ya(a, d);
	        f = [];
	        break;
	      case "option":
	        e = eb(a, e);
	        d = eb(a, d);
	        f = [];
	        break;
	      case "select":
	        e = objectAssign({}, e, {
	          value: void 0
	        });
	        d = objectAssign({}, d, {
	          value: void 0
	        });
	        f = [];
	        break;
	      case "textarea":
	        e = gb(a, e);
	        d = gb(a, d);
	        f = [];
	        break;
	      default:
	        "function" !== typeof e.onClick && "function" === typeof d.onClick && (a.onclick = jf);
	    }
	    vb(c, d);
	    var g;
	    c = null;
	    for (l in e) if (!d.hasOwnProperty(l) && e.hasOwnProperty(l) && null != e[l]) if ("style" === l) {
	      var h = e[l];
	      for (g in h) h.hasOwnProperty(g) && (c || (c = {}), c[g] = "");
	    } else "dangerouslySetInnerHTML" !== l && "children" !== l && "suppressContentEditableWarning" !== l && "suppressHydrationWarning" !== l && "autoFocus" !== l && (ca.hasOwnProperty(l) ? f || (f = []) : (f = f || []).push(l, null));
	    for (l in d) {
	      var k = d[l];
	      h = null != e ? e[l] : void 0;
	      if (d.hasOwnProperty(l) && k !== h && (null != k || null != h)) if ("style" === l) {
	        if (h) {
	          for (g in h) !h.hasOwnProperty(g) || k && k.hasOwnProperty(g) || (c || (c = {}), c[g] = "");
	          for (g in k) k.hasOwnProperty(g) && h[g] !== k[g] && (c || (c = {}), c[g] = k[g]);
	        } else c || (f || (f = []), f.push(l, c)), c = k;
	      } else "dangerouslySetInnerHTML" === l ? (k = k ? k.__html : void 0, h = h ? h.__html : void 0, null != k && h !== k && (f = f || []).push(l, k)) : "children" === l ? "string" !== typeof k && "number" !== typeof k || (f = f || []).push(l, "" + k) : "suppressContentEditableWarning" !== l && "suppressHydrationWarning" !== l && (ca.hasOwnProperty(l) ? (null != k && "onScroll" === l && G$1("scroll", a), f || h === k || (f = [])) : "object" === typeof k && null !== k && k.$$typeof === Ga ? k.toString() : (f = f || []).push(l, k));
	    }
	    c && (f = f || []).push("style", c);
	    var l = f;
	    if (b.updateQueue = l) b.flags |= 4;
	  }
	};
	Ei = function (a, b, c, d) {
	  c !== d && (b.flags |= 4);
	};
	function Fi(a, b) {
	  if (!lh) switch (a.tailMode) {
	    case "hidden":
	      b = a.tail;
	      for (var c = null; null !== b;) null !== b.alternate && (c = b), b = b.sibling;
	      null === c ? a.tail = null : c.sibling = null;
	      break;
	    case "collapsed":
	      c = a.tail;
	      for (var d = null; null !== c;) null !== c.alternate && (d = c), c = c.sibling;
	      null === d ? b || null === a.tail ? a.tail = null : a.tail.sibling = null : d.sibling = null;
	  }
	}
	function Gi(a, b, c) {
	  var d = b.pendingProps;
	  switch (b.tag) {
	    case 2:
	    case 16:
	    case 15:
	    case 0:
	    case 11:
	    case 7:
	    case 8:
	    case 12:
	    case 9:
	    case 14:
	      return null;
	    case 1:
	      return Ff(b.type) && Gf(), null;
	    case 3:
	      fh();
	      H$1(N$1);
	      H$1(M$1);
	      uh();
	      d = b.stateNode;
	      d.pendingContext && (d.context = d.pendingContext, d.pendingContext = null);
	      if (null === a || null === a.child) rh(b) ? b.flags |= 4 : d.hydrate || (b.flags |= 256);
	      Ci(b);
	      return null;
	    case 5:
	      hh(b);
	      var e = dh(ch.current);
	      c = b.type;
	      if (null !== a && null != b.stateNode) Di(a, b, c, d, e), a.ref !== b.ref && (b.flags |= 128);else {
	        if (!d) {
	          if (null === b.stateNode) throw Error(y$2(166));
	          return null;
	        }
	        a = dh(ah.current);
	        if (rh(b)) {
	          d = b.stateNode;
	          c = b.type;
	          var f = b.memoizedProps;
	          d[wf] = b;
	          d[xf] = f;
	          switch (c) {
	            case "dialog":
	              G$1("cancel", d);
	              G$1("close", d);
	              break;
	            case "iframe":
	            case "object":
	            case "embed":
	              G$1("load", d);
	              break;
	            case "video":
	            case "audio":
	              for (a = 0; a < Xe.length; a++) G$1(Xe[a], d);
	              break;
	            case "source":
	              G$1("error", d);
	              break;
	            case "img":
	            case "image":
	            case "link":
	              G$1("error", d);
	              G$1("load", d);
	              break;
	            case "details":
	              G$1("toggle", d);
	              break;
	            case "input":
	              Za(d, f);
	              G$1("invalid", d);
	              break;
	            case "select":
	              d._wrapperState = {
	                wasMultiple: !!f.multiple
	              };
	              G$1("invalid", d);
	              break;
	            case "textarea":
	              hb(d, f), G$1("invalid", d);
	          }
	          vb(c, f);
	          a = null;
	          for (var g in f) f.hasOwnProperty(g) && (e = f[g], "children" === g ? "string" === typeof e ? d.textContent !== e && (a = ["children", e]) : "number" === typeof e && d.textContent !== "" + e && (a = ["children", "" + e]) : ca.hasOwnProperty(g) && null != e && "onScroll" === g && G$1("scroll", d));
	          switch (c) {
	            case "input":
	              Va(d);
	              cb(d, f, !0);
	              break;
	            case "textarea":
	              Va(d);
	              jb(d);
	              break;
	            case "select":
	            case "option":
	              break;
	            default:
	              "function" === typeof f.onClick && (d.onclick = jf);
	          }
	          d = a;
	          b.updateQueue = d;
	          null !== d && (b.flags |= 4);
	        } else {
	          g = 9 === e.nodeType ? e : e.ownerDocument;
	          a === kb.html && (a = lb(c));
	          a === kb.html ? "script" === c ? (a = g.createElement("div"), a.innerHTML = "<script>\x3c/script>", a = a.removeChild(a.firstChild)) : "string" === typeof d.is ? a = g.createElement(c, {
	            is: d.is
	          }) : (a = g.createElement(c), "select" === c && (g = a, d.multiple ? g.multiple = !0 : d.size && (g.size = d.size))) : a = g.createElementNS(a, c);
	          a[wf] = b;
	          a[xf] = d;
	          Bi(a, b, !1, !1);
	          b.stateNode = a;
	          g = wb(c, d);
	          switch (c) {
	            case "dialog":
	              G$1("cancel", a);
	              G$1("close", a);
	              e = d;
	              break;
	            case "iframe":
	            case "object":
	            case "embed":
	              G$1("load", a);
	              e = d;
	              break;
	            case "video":
	            case "audio":
	              for (e = 0; e < Xe.length; e++) G$1(Xe[e], a);
	              e = d;
	              break;
	            case "source":
	              G$1("error", a);
	              e = d;
	              break;
	            case "img":
	            case "image":
	            case "link":
	              G$1("error", a);
	              G$1("load", a);
	              e = d;
	              break;
	            case "details":
	              G$1("toggle", a);
	              e = d;
	              break;
	            case "input":
	              Za(a, d);
	              e = Ya(a, d);
	              G$1("invalid", a);
	              break;
	            case "option":
	              e = eb(a, d);
	              break;
	            case "select":
	              a._wrapperState = {
	                wasMultiple: !!d.multiple
	              };
	              e = objectAssign({}, d, {
	                value: void 0
	              });
	              G$1("invalid", a);
	              break;
	            case "textarea":
	              hb(a, d);
	              e = gb(a, d);
	              G$1("invalid", a);
	              break;
	            default:
	              e = d;
	          }
	          vb(c, e);
	          var h = e;
	          for (f in h) if (h.hasOwnProperty(f)) {
	            var k = h[f];
	            "style" === f ? tb(a, k) : "dangerouslySetInnerHTML" === f ? (k = k ? k.__html : void 0, null != k && ob(a, k)) : "children" === f ? "string" === typeof k ? ("textarea" !== c || "" !== k) && pb(a, k) : "number" === typeof k && pb(a, "" + k) : "suppressContentEditableWarning" !== f && "suppressHydrationWarning" !== f && "autoFocus" !== f && (ca.hasOwnProperty(f) ? null != k && "onScroll" === f && G$1("scroll", a) : null != k && qa(a, f, k, g));
	          }
	          switch (c) {
	            case "input":
	              Va(a);
	              cb(a, d, !1);
	              break;
	            case "textarea":
	              Va(a);
	              jb(a);
	              break;
	            case "option":
	              null != d.value && a.setAttribute("value", "" + Sa(d.value));
	              break;
	            case "select":
	              a.multiple = !!d.multiple;
	              f = d.value;
	              null != f ? fb(a, !!d.multiple, f, !1) : null != d.defaultValue && fb(a, !!d.multiple, d.defaultValue, !0);
	              break;
	            default:
	              "function" === typeof e.onClick && (a.onclick = jf);
	          }
	          mf(c, d) && (b.flags |= 4);
	        }
	        null !== b.ref && (b.flags |= 128);
	      }
	      return null;
	    case 6:
	      if (a && null != b.stateNode) Ei(a, b, a.memoizedProps, d);else {
	        if ("string" !== typeof d && null === b.stateNode) throw Error(y$2(166));
	        c = dh(ch.current);
	        dh(ah.current);
	        rh(b) ? (d = b.stateNode, c = b.memoizedProps, d[wf] = b, d.nodeValue !== c && (b.flags |= 4)) : (d = (9 === c.nodeType ? c : c.ownerDocument).createTextNode(d), d[wf] = b, b.stateNode = d);
	      }
	      return null;
	    case 13:
	      H$1(P$1);
	      d = b.memoizedState;
	      if (0 !== (b.flags & 64)) return b.lanes = c, b;
	      d = null !== d;
	      c = !1;
	      null === a ? void 0 !== b.memoizedProps.fallback && rh(b) : c = null !== a.memoizedState;
	      if (d && !c && 0 !== (b.mode & 2)) if (null === a && !0 !== b.memoizedProps.unstable_avoidThisFallback || 0 !== (P$1.current & 1)) 0 === V$1 && (V$1 = 3);else {
	        if (0 === V$1 || 3 === V$1) V$1 = 4;
	        null === U$1 || 0 === (Dg & 134217727) && 0 === (Hi & 134217727) || Ii(U$1, W$1);
	      }
	      if (d || c) b.flags |= 4;
	      return null;
	    case 4:
	      return fh(), Ci(b), null === a && cf(b.stateNode.containerInfo), null;
	    case 10:
	      return rg(b), null;
	    case 17:
	      return Ff(b.type) && Gf(), null;
	    case 19:
	      H$1(P$1);
	      d = b.memoizedState;
	      if (null === d) return null;
	      f = 0 !== (b.flags & 64);
	      g = d.rendering;
	      if (null === g) {
	        if (f) Fi(d, !1);else {
	          if (0 !== V$1 || null !== a && 0 !== (a.flags & 64)) for (a = b.child; null !== a;) {
	            g = ih(a);
	            if (null !== g) {
	              b.flags |= 64;
	              Fi(d, !1);
	              f = g.updateQueue;
	              null !== f && (b.updateQueue = f, b.flags |= 4);
	              null === d.lastEffect && (b.firstEffect = null);
	              b.lastEffect = d.lastEffect;
	              d = c;
	              for (c = b.child; null !== c;) f = c, a = d, f.flags &= 2, f.nextEffect = null, f.firstEffect = null, f.lastEffect = null, g = f.alternate, null === g ? (f.childLanes = 0, f.lanes = a, f.child = null, f.memoizedProps = null, f.memoizedState = null, f.updateQueue = null, f.dependencies = null, f.stateNode = null) : (f.childLanes = g.childLanes, f.lanes = g.lanes, f.child = g.child, f.memoizedProps = g.memoizedProps, f.memoizedState = g.memoizedState, f.updateQueue = g.updateQueue, f.type = g.type, a = g.dependencies, f.dependencies = null === a ? null : {
	                lanes: a.lanes,
	                firstContext: a.firstContext
	              }), c = c.sibling;
	              I$1(P$1, P$1.current & 1 | 2);
	              return b.child;
	            }
	            a = a.sibling;
	          }
	          null !== d.tail && O$1() > Ji && (b.flags |= 64, f = !0, Fi(d, !1), b.lanes = 33554432);
	        }
	      } else {
	        if (!f) if (a = ih(g), null !== a) {
	          if (b.flags |= 64, f = !0, c = a.updateQueue, null !== c && (b.updateQueue = c, b.flags |= 4), Fi(d, !0), null === d.tail && "hidden" === d.tailMode && !g.alternate && !lh) return b = b.lastEffect = d.lastEffect, null !== b && (b.nextEffect = null), null;
	        } else 2 * O$1() - d.renderingStartTime > Ji && 1073741824 !== c && (b.flags |= 64, f = !0, Fi(d, !1), b.lanes = 33554432);
	        d.isBackwards ? (g.sibling = b.child, b.child = g) : (c = d.last, null !== c ? c.sibling = g : b.child = g, d.last = g);
	      }
	      return null !== d.tail ? (c = d.tail, d.rendering = c, d.tail = c.sibling, d.lastEffect = b.lastEffect, d.renderingStartTime = O$1(), c.sibling = null, b = P$1.current, I$1(P$1, f ? b & 1 | 2 : b & 1), c) : null;
	    case 23:
	    case 24:
	      return Ki(), null !== a && null !== a.memoizedState !== (null !== b.memoizedState) && "unstable-defer-without-hiding" !== d.mode && (b.flags |= 4), null;
	  }
	  throw Error(y$2(156, b.tag));
	}
	function Li(a) {
	  switch (a.tag) {
	    case 1:
	      Ff(a.type) && Gf();
	      var b = a.flags;
	      return b & 4096 ? (a.flags = b & -4097 | 64, a) : null;
	    case 3:
	      fh();
	      H$1(N$1);
	      H$1(M$1);
	      uh();
	      b = a.flags;
	      if (0 !== (b & 64)) throw Error(y$2(285));
	      a.flags = b & -4097 | 64;
	      return a;
	    case 5:
	      return hh(a), null;
	    case 13:
	      return H$1(P$1), b = a.flags, b & 4096 ? (a.flags = b & -4097 | 64, a) : null;
	    case 19:
	      return H$1(P$1), null;
	    case 4:
	      return fh(), null;
	    case 10:
	      return rg(a), null;
	    case 23:
	    case 24:
	      return Ki(), null;
	    default:
	      return null;
	  }
	}
	function Mi(a, b) {
	  try {
	    var c = "",
	      d = b;
	    do c += Qa(d), d = d.return; while (d);
	    var e = c;
	  } catch (f) {
	    e = "\nError generating stack: " + f.message + "\n" + f.stack;
	  }
	  return {
	    value: a,
	    source: b,
	    stack: e
	  };
	}
	function Ni(a, b) {
	  try {
	    console.error(b.value);
	  } catch (c) {
	    setTimeout(function () {
	      throw c;
	    });
	  }
	}
	var Oi = "function" === typeof WeakMap ? WeakMap : Map;
	function Pi(a, b, c) {
	  c = zg(-1, c);
	  c.tag = 3;
	  c.payload = {
	    element: null
	  };
	  var d = b.value;
	  c.callback = function () {
	    Qi || (Qi = !0, Ri = d);
	    Ni(a, b);
	  };
	  return c;
	}
	function Si(a, b, c) {
	  c = zg(-1, c);
	  c.tag = 3;
	  var d = a.type.getDerivedStateFromError;
	  if ("function" === typeof d) {
	    var e = b.value;
	    c.payload = function () {
	      Ni(a, b);
	      return d(e);
	    };
	  }
	  var f = a.stateNode;
	  null !== f && "function" === typeof f.componentDidCatch && (c.callback = function () {
	    "function" !== typeof d && (null === Ti ? Ti = new Set([this]) : Ti.add(this), Ni(a, b));
	    var c = b.stack;
	    this.componentDidCatch(b.value, {
	      componentStack: null !== c ? c : ""
	    });
	  });
	  return c;
	}
	var Ui = "function" === typeof WeakSet ? WeakSet : Set;
	function Vi(a) {
	  var b = a.ref;
	  if (null !== b) if ("function" === typeof b) try {
	    b(null);
	  } catch (c) {
	    Wi(a, c);
	  } else b.current = null;
	}
	function Xi(a, b) {
	  switch (b.tag) {
	    case 0:
	    case 11:
	    case 15:
	    case 22:
	      return;
	    case 1:
	      if (b.flags & 256 && null !== a) {
	        var c = a.memoizedProps,
	          d = a.memoizedState;
	        a = b.stateNode;
	        b = a.getSnapshotBeforeUpdate(b.elementType === b.type ? c : lg(b.type, c), d);
	        a.__reactInternalSnapshotBeforeUpdate = b;
	      }
	      return;
	    case 3:
	      b.flags & 256 && qf(b.stateNode.containerInfo);
	      return;
	    case 5:
	    case 6:
	    case 4:
	    case 17:
	      return;
	  }
	  throw Error(y$2(163));
	}
	function Yi(a, b, c) {
	  switch (c.tag) {
	    case 0:
	    case 11:
	    case 15:
	    case 22:
	      b = c.updateQueue;
	      b = null !== b ? b.lastEffect : null;
	      if (null !== b) {
	        a = b = b.next;
	        do {
	          if (3 === (a.tag & 3)) {
	            var d = a.create;
	            a.destroy = d();
	          }
	          a = a.next;
	        } while (a !== b);
	      }
	      b = c.updateQueue;
	      b = null !== b ? b.lastEffect : null;
	      if (null !== b) {
	        a = b = b.next;
	        do {
	          var e = a;
	          d = e.next;
	          e = e.tag;
	          0 !== (e & 4) && 0 !== (e & 1) && (Zi(c, a), $i(c, a));
	          a = d;
	        } while (a !== b);
	      }
	      return;
	    case 1:
	      a = c.stateNode;
	      c.flags & 4 && (null === b ? a.componentDidMount() : (d = c.elementType === c.type ? b.memoizedProps : lg(c.type, b.memoizedProps), a.componentDidUpdate(d, b.memoizedState, a.__reactInternalSnapshotBeforeUpdate)));
	      b = c.updateQueue;
	      null !== b && Eg(c, b, a);
	      return;
	    case 3:
	      b = c.updateQueue;
	      if (null !== b) {
	        a = null;
	        if (null !== c.child) switch (c.child.tag) {
	          case 5:
	            a = c.child.stateNode;
	            break;
	          case 1:
	            a = c.child.stateNode;
	        }
	        Eg(c, b, a);
	      }
	      return;
	    case 5:
	      a = c.stateNode;
	      null === b && c.flags & 4 && mf(c.type, c.memoizedProps) && a.focus();
	      return;
	    case 6:
	      return;
	    case 4:
	      return;
	    case 12:
	      return;
	    case 13:
	      null === c.memoizedState && (c = c.alternate, null !== c && (c = c.memoizedState, null !== c && (c = c.dehydrated, null !== c && Cc(c))));
	      return;
	    case 19:
	    case 17:
	    case 20:
	    case 21:
	    case 23:
	    case 24:
	      return;
	  }
	  throw Error(y$2(163));
	}
	function aj(a, b) {
	  for (var c = a;;) {
	    if (5 === c.tag) {
	      var d = c.stateNode;
	      if (b) d = d.style, "function" === typeof d.setProperty ? d.setProperty("display", "none", "important") : d.display = "none";else {
	        d = c.stateNode;
	        var e = c.memoizedProps.style;
	        e = void 0 !== e && null !== e && e.hasOwnProperty("display") ? e.display : null;
	        d.style.display = sb("display", e);
	      }
	    } else if (6 === c.tag) c.stateNode.nodeValue = b ? "" : c.memoizedProps;else if ((23 !== c.tag && 24 !== c.tag || null === c.memoizedState || c === a) && null !== c.child) {
	      c.child.return = c;
	      c = c.child;
	      continue;
	    }
	    if (c === a) break;
	    for (; null === c.sibling;) {
	      if (null === c.return || c.return === a) return;
	      c = c.return;
	    }
	    c.sibling.return = c.return;
	    c = c.sibling;
	  }
	}
	function bj(a, b) {
	  if (Mf && "function" === typeof Mf.onCommitFiberUnmount) try {
	    Mf.onCommitFiberUnmount(Lf, b);
	  } catch (f) {}
	  switch (b.tag) {
	    case 0:
	    case 11:
	    case 14:
	    case 15:
	    case 22:
	      a = b.updateQueue;
	      if (null !== a && (a = a.lastEffect, null !== a)) {
	        var c = a = a.next;
	        do {
	          var d = c,
	            e = d.destroy;
	          d = d.tag;
	          if (void 0 !== e) if (0 !== (d & 4)) Zi(b, c);else {
	            d = b;
	            try {
	              e();
	            } catch (f) {
	              Wi(d, f);
	            }
	          }
	          c = c.next;
	        } while (c !== a);
	      }
	      break;
	    case 1:
	      Vi(b);
	      a = b.stateNode;
	      if ("function" === typeof a.componentWillUnmount) try {
	        a.props = b.memoizedProps, a.state = b.memoizedState, a.componentWillUnmount();
	      } catch (f) {
	        Wi(b, f);
	      }
	      break;
	    case 5:
	      Vi(b);
	      break;
	    case 4:
	      cj(a, b);
	  }
	}
	function dj(a) {
	  a.alternate = null;
	  a.child = null;
	  a.dependencies = null;
	  a.firstEffect = null;
	  a.lastEffect = null;
	  a.memoizedProps = null;
	  a.memoizedState = null;
	  a.pendingProps = null;
	  a.return = null;
	  a.updateQueue = null;
	}
	function ej(a) {
	  return 5 === a.tag || 3 === a.tag || 4 === a.tag;
	}
	function fj(a) {
	  a: {
	    for (var b = a.return; null !== b;) {
	      if (ej(b)) break a;
	      b = b.return;
	    }
	    throw Error(y$2(160));
	  }
	  var c = b;
	  b = c.stateNode;
	  switch (c.tag) {
	    case 5:
	      var d = !1;
	      break;
	    case 3:
	      b = b.containerInfo;
	      d = !0;
	      break;
	    case 4:
	      b = b.containerInfo;
	      d = !0;
	      break;
	    default:
	      throw Error(y$2(161));
	  }
	  c.flags & 16 && (pb(b, ""), c.flags &= -17);
	  a: b: for (c = a;;) {
	    for (; null === c.sibling;) {
	      if (null === c.return || ej(c.return)) {
	        c = null;
	        break a;
	      }
	      c = c.return;
	    }
	    c.sibling.return = c.return;
	    for (c = c.sibling; 5 !== c.tag && 6 !== c.tag && 18 !== c.tag;) {
	      if (c.flags & 2) continue b;
	      if (null === c.child || 4 === c.tag) continue b;else c.child.return = c, c = c.child;
	    }
	    if (!(c.flags & 2)) {
	      c = c.stateNode;
	      break a;
	    }
	  }
	  d ? gj(a, c, b) : hj(a, c, b);
	}
	function gj(a, b, c) {
	  var d = a.tag,
	    e = 5 === d || 6 === d;
	  if (e) a = e ? a.stateNode : a.stateNode.instance, b ? 8 === c.nodeType ? c.parentNode.insertBefore(a, b) : c.insertBefore(a, b) : (8 === c.nodeType ? (b = c.parentNode, b.insertBefore(a, c)) : (b = c, b.appendChild(a)), c = c._reactRootContainer, null !== c && void 0 !== c || null !== b.onclick || (b.onclick = jf));else if (4 !== d && (a = a.child, null !== a)) for (gj(a, b, c), a = a.sibling; null !== a;) gj(a, b, c), a = a.sibling;
	}
	function hj(a, b, c) {
	  var d = a.tag,
	    e = 5 === d || 6 === d;
	  if (e) a = e ? a.stateNode : a.stateNode.instance, b ? c.insertBefore(a, b) : c.appendChild(a);else if (4 !== d && (a = a.child, null !== a)) for (hj(a, b, c), a = a.sibling; null !== a;) hj(a, b, c), a = a.sibling;
	}
	function cj(a, b) {
	  for (var c = b, d = !1, e, f;;) {
	    if (!d) {
	      d = c.return;
	      a: for (;;) {
	        if (null === d) throw Error(y$2(160));
	        e = d.stateNode;
	        switch (d.tag) {
	          case 5:
	            f = !1;
	            break a;
	          case 3:
	            e = e.containerInfo;
	            f = !0;
	            break a;
	          case 4:
	            e = e.containerInfo;
	            f = !0;
	            break a;
	        }
	        d = d.return;
	      }
	      d = !0;
	    }
	    if (5 === c.tag || 6 === c.tag) {
	      a: for (var g = a, h = c, k = h;;) if (bj(g, k), null !== k.child && 4 !== k.tag) k.child.return = k, k = k.child;else {
	        if (k === h) break a;
	        for (; null === k.sibling;) {
	          if (null === k.return || k.return === h) break a;
	          k = k.return;
	        }
	        k.sibling.return = k.return;
	        k = k.sibling;
	      }
	      f ? (g = e, h = c.stateNode, 8 === g.nodeType ? g.parentNode.removeChild(h) : g.removeChild(h)) : e.removeChild(c.stateNode);
	    } else if (4 === c.tag) {
	      if (null !== c.child) {
	        e = c.stateNode.containerInfo;
	        f = !0;
	        c.child.return = c;
	        c = c.child;
	        continue;
	      }
	    } else if (bj(a, c), null !== c.child) {
	      c.child.return = c;
	      c = c.child;
	      continue;
	    }
	    if (c === b) break;
	    for (; null === c.sibling;) {
	      if (null === c.return || c.return === b) return;
	      c = c.return;
	      4 === c.tag && (d = !1);
	    }
	    c.sibling.return = c.return;
	    c = c.sibling;
	  }
	}
	function ij(a, b) {
	  switch (b.tag) {
	    case 0:
	    case 11:
	    case 14:
	    case 15:
	    case 22:
	      var c = b.updateQueue;
	      c = null !== c ? c.lastEffect : null;
	      if (null !== c) {
	        var d = c = c.next;
	        do 3 === (d.tag & 3) && (a = d.destroy, d.destroy = void 0, void 0 !== a && a()), d = d.next; while (d !== c);
	      }
	      return;
	    case 1:
	      return;
	    case 5:
	      c = b.stateNode;
	      if (null != c) {
	        d = b.memoizedProps;
	        var e = null !== a ? a.memoizedProps : d;
	        a = b.type;
	        var f = b.updateQueue;
	        b.updateQueue = null;
	        if (null !== f) {
	          c[xf] = d;
	          "input" === a && "radio" === d.type && null != d.name && $a(c, d);
	          wb(a, e);
	          b = wb(a, d);
	          for (e = 0; e < f.length; e += 2) {
	            var g = f[e],
	              h = f[e + 1];
	            "style" === g ? tb(c, h) : "dangerouslySetInnerHTML" === g ? ob(c, h) : "children" === g ? pb(c, h) : qa(c, g, h, b);
	          }
	          switch (a) {
	            case "input":
	              ab(c, d);
	              break;
	            case "textarea":
	              ib(c, d);
	              break;
	            case "select":
	              a = c._wrapperState.wasMultiple, c._wrapperState.wasMultiple = !!d.multiple, f = d.value, null != f ? fb(c, !!d.multiple, f, !1) : a !== !!d.multiple && (null != d.defaultValue ? fb(c, !!d.multiple, d.defaultValue, !0) : fb(c, !!d.multiple, d.multiple ? [] : "", !1));
	          }
	        }
	      }
	      return;
	    case 6:
	      if (null === b.stateNode) throw Error(y$2(162));
	      b.stateNode.nodeValue = b.memoizedProps;
	      return;
	    case 3:
	      c = b.stateNode;
	      c.hydrate && (c.hydrate = !1, Cc(c.containerInfo));
	      return;
	    case 12:
	      return;
	    case 13:
	      null !== b.memoizedState && (jj = O$1(), aj(b.child, !0));
	      kj(b);
	      return;
	    case 19:
	      kj(b);
	      return;
	    case 17:
	      return;
	    case 23:
	    case 24:
	      aj(b, null !== b.memoizedState);
	      return;
	  }
	  throw Error(y$2(163));
	}
	function kj(a) {
	  var b = a.updateQueue;
	  if (null !== b) {
	    a.updateQueue = null;
	    var c = a.stateNode;
	    null === c && (c = a.stateNode = new Ui());
	    b.forEach(function (b) {
	      var d = lj.bind(null, a, b);
	      c.has(b) || (c.add(b), b.then(d, d));
	    });
	  }
	}
	function mj(a, b) {
	  return null !== a && (a = a.memoizedState, null === a || null !== a.dehydrated) ? (b = b.memoizedState, null !== b && null === b.dehydrated) : !1;
	}
	var nj = Math.ceil,
	  oj = ra.ReactCurrentDispatcher,
	  pj = ra.ReactCurrentOwner,
	  X$1 = 0,
	  U$1 = null,
	  Y = null,
	  W$1 = 0,
	  qj = 0,
	  rj = Bf(0),
	  V$1 = 0,
	  sj = null,
	  tj = 0,
	  Dg = 0,
	  Hi = 0,
	  uj = 0,
	  vj = null,
	  jj = 0,
	  Ji = Infinity;
	function wj() {
	  Ji = O$1() + 500;
	}
	var Z$1 = null,
	  Qi = !1,
	  Ri = null,
	  Ti = null,
	  xj = !1,
	  yj = null,
	  zj = 90,
	  Aj = [],
	  Bj = [],
	  Cj = null,
	  Dj = 0,
	  Ej = null,
	  Fj = -1,
	  Gj = 0,
	  Hj = 0,
	  Ij = null,
	  Jj = !1;
	function Hg() {
	  return 0 !== (X$1 & 48) ? O$1() : -1 !== Fj ? Fj : Fj = O$1();
	}
	function Ig(a) {
	  a = a.mode;
	  if (0 === (a & 2)) return 1;
	  if (0 === (a & 4)) return 99 === eg() ? 1 : 2;
	  0 === Gj && (Gj = tj);
	  if (0 !== kg.transition) {
	    0 !== Hj && (Hj = null !== vj ? vj.pendingLanes : 0);
	    a = Gj;
	    var b = 4186112 & ~Hj;
	    b &= -b;
	    0 === b && (a = 4186112 & ~a, b = a & -a, 0 === b && (b = 8192));
	    return b;
	  }
	  a = eg();
	  0 !== (X$1 & 4) && 98 === a ? a = Xc(12, Gj) : (a = Sc(a), a = Xc(a, Gj));
	  return a;
	}
	function Jg(a, b, c) {
	  if (50 < Dj) throw Dj = 0, Ej = null, Error(y$2(185));
	  a = Kj(a, b);
	  if (null === a) return null;
	  $c(a, b, c);
	  a === U$1 && (Hi |= b, 4 === V$1 && Ii(a, W$1));
	  var d = eg();
	  1 === b ? 0 !== (X$1 & 8) && 0 === (X$1 & 48) ? Lj(a) : (Mj(a, c), 0 === X$1 && (wj(), ig())) : (0 === (X$1 & 4) || 98 !== d && 99 !== d || (null === Cj ? Cj = new Set([a]) : Cj.add(a)), Mj(a, c));
	  vj = a;
	}
	function Kj(a, b) {
	  a.lanes |= b;
	  var c = a.alternate;
	  null !== c && (c.lanes |= b);
	  c = a;
	  for (a = a.return; null !== a;) a.childLanes |= b, c = a.alternate, null !== c && (c.childLanes |= b), c = a, a = a.return;
	  return 3 === c.tag ? c.stateNode : null;
	}
	function Mj(a, b) {
	  for (var c = a.callbackNode, d = a.suspendedLanes, e = a.pingedLanes, f = a.expirationTimes, g = a.pendingLanes; 0 < g;) {
	    var h = 31 - Vc(g),
	      k = 1 << h,
	      l = f[h];
	    if (-1 === l) {
	      if (0 === (k & d) || 0 !== (k & e)) {
	        l = b;
	        Rc(k);
	        var n = F$1;
	        f[h] = 10 <= n ? l + 250 : 6 <= n ? l + 5E3 : -1;
	      }
	    } else l <= b && (a.expiredLanes |= k);
	    g &= ~k;
	  }
	  d = Uc(a, a === U$1 ? W$1 : 0);
	  b = F$1;
	  if (0 === d) null !== c && (c !== Zf && Pf(c), a.callbackNode = null, a.callbackPriority = 0);else {
	    if (null !== c) {
	      if (a.callbackPriority === b) return;
	      c !== Zf && Pf(c);
	    }
	    15 === b ? (c = Lj.bind(null, a), null === ag ? (ag = [c], bg = Of(Uf, jg)) : ag.push(c), c = Zf) : 14 === b ? c = hg(99, Lj.bind(null, a)) : (c = Tc(b), c = hg(c, Nj.bind(null, a)));
	    a.callbackPriority = b;
	    a.callbackNode = c;
	  }
	}
	function Nj(a) {
	  Fj = -1;
	  Hj = Gj = 0;
	  if (0 !== (X$1 & 48)) throw Error(y$2(327));
	  var b = a.callbackNode;
	  if (Oj() && a.callbackNode !== b) return null;
	  var c = Uc(a, a === U$1 ? W$1 : 0);
	  if (0 === c) return null;
	  var d = c;
	  var e = X$1;
	  X$1 |= 16;
	  var f = Pj();
	  if (U$1 !== a || W$1 !== d) wj(), Qj(a, d);
	  do try {
	    Rj();
	    break;
	  } catch (h) {
	    Sj(a, h);
	  } while (1);
	  qg();
	  oj.current = f;
	  X$1 = e;
	  null !== Y ? d = 0 : (U$1 = null, W$1 = 0, d = V$1);
	  if (0 !== (tj & Hi)) Qj(a, 0);else if (0 !== d) {
	    2 === d && (X$1 |= 64, a.hydrate && (a.hydrate = !1, qf(a.containerInfo)), c = Wc(a), 0 !== c && (d = Tj(a, c)));
	    if (1 === d) throw b = sj, Qj(a, 0), Ii(a, c), Mj(a, O$1()), b;
	    a.finishedWork = a.current.alternate;
	    a.finishedLanes = c;
	    switch (d) {
	      case 0:
	      case 1:
	        throw Error(y$2(345));
	      case 2:
	        Uj(a);
	        break;
	      case 3:
	        Ii(a, c);
	        if ((c & 62914560) === c && (d = jj + 500 - O$1(), 10 < d)) {
	          if (0 !== Uc(a, 0)) break;
	          e = a.suspendedLanes;
	          if ((e & c) !== c) {
	            Hg();
	            a.pingedLanes |= a.suspendedLanes & e;
	            break;
	          }
	          a.timeoutHandle = of(Uj.bind(null, a), d);
	          break;
	        }
	        Uj(a);
	        break;
	      case 4:
	        Ii(a, c);
	        if ((c & 4186112) === c) break;
	        d = a.eventTimes;
	        for (e = -1; 0 < c;) {
	          var g = 31 - Vc(c);
	          f = 1 << g;
	          g = d[g];
	          g > e && (e = g);
	          c &= ~f;
	        }
	        c = e;
	        c = O$1() - c;
	        c = (120 > c ? 120 : 480 > c ? 480 : 1080 > c ? 1080 : 1920 > c ? 1920 : 3E3 > c ? 3E3 : 4320 > c ? 4320 : 1960 * nj(c / 1960)) - c;
	        if (10 < c) {
	          a.timeoutHandle = of(Uj.bind(null, a), c);
	          break;
	        }
	        Uj(a);
	        break;
	      case 5:
	        Uj(a);
	        break;
	      default:
	        throw Error(y$2(329));
	    }
	  }
	  Mj(a, O$1());
	  return a.callbackNode === b ? Nj.bind(null, a) : null;
	}
	function Ii(a, b) {
	  b &= ~uj;
	  b &= ~Hi;
	  a.suspendedLanes |= b;
	  a.pingedLanes &= ~b;
	  for (a = a.expirationTimes; 0 < b;) {
	    var c = 31 - Vc(b),
	      d = 1 << c;
	    a[c] = -1;
	    b &= ~d;
	  }
	}
	function Lj(a) {
	  if (0 !== (X$1 & 48)) throw Error(y$2(327));
	  Oj();
	  if (a === U$1 && 0 !== (a.expiredLanes & W$1)) {
	    var b = W$1;
	    var c = Tj(a, b);
	    0 !== (tj & Hi) && (b = Uc(a, b), c = Tj(a, b));
	  } else b = Uc(a, 0), c = Tj(a, b);
	  0 !== a.tag && 2 === c && (X$1 |= 64, a.hydrate && (a.hydrate = !1, qf(a.containerInfo)), b = Wc(a), 0 !== b && (c = Tj(a, b)));
	  if (1 === c) throw c = sj, Qj(a, 0), Ii(a, b), Mj(a, O$1()), c;
	  a.finishedWork = a.current.alternate;
	  a.finishedLanes = b;
	  Uj(a);
	  Mj(a, O$1());
	  return null;
	}
	function Vj() {
	  if (null !== Cj) {
	    var a = Cj;
	    Cj = null;
	    a.forEach(function (a) {
	      a.expiredLanes |= 24 & a.pendingLanes;
	      Mj(a, O$1());
	    });
	  }
	  ig();
	}
	function Wj(a, b) {
	  var c = X$1;
	  X$1 |= 1;
	  try {
	    return a(b);
	  } finally {
	    X$1 = c, 0 === X$1 && (wj(), ig());
	  }
	}
	function Xj(a, b) {
	  var c = X$1;
	  X$1 &= -2;
	  X$1 |= 8;
	  try {
	    return a(b);
	  } finally {
	    X$1 = c, 0 === X$1 && (wj(), ig());
	  }
	}
	function ni(a, b) {
	  I$1(rj, qj);
	  qj |= b;
	  tj |= b;
	}
	function Ki() {
	  qj = rj.current;
	  H$1(rj);
	}
	function Qj(a, b) {
	  a.finishedWork = null;
	  a.finishedLanes = 0;
	  var c = a.timeoutHandle;
	  -1 !== c && (a.timeoutHandle = -1, pf(c));
	  if (null !== Y) for (c = Y.return; null !== c;) {
	    var d = c;
	    switch (d.tag) {
	      case 1:
	        d = d.type.childContextTypes;
	        null !== d && void 0 !== d && Gf();
	        break;
	      case 3:
	        fh();
	        H$1(N$1);
	        H$1(M$1);
	        uh();
	        break;
	      case 5:
	        hh(d);
	        break;
	      case 4:
	        fh();
	        break;
	      case 13:
	        H$1(P$1);
	        break;
	      case 19:
	        H$1(P$1);
	        break;
	      case 10:
	        rg(d);
	        break;
	      case 23:
	      case 24:
	        Ki();
	    }
	    c = c.return;
	  }
	  U$1 = a;
	  Y = Tg(a.current, null);
	  W$1 = qj = tj = b;
	  V$1 = 0;
	  sj = null;
	  uj = Hi = Dg = 0;
	}
	function Sj(a, b) {
	  do {
	    var c = Y;
	    try {
	      qg();
	      vh.current = Gh;
	      if (yh) {
	        for (var d = R$1.memoizedState; null !== d;) {
	          var e = d.queue;
	          null !== e && (e.pending = null);
	          d = d.next;
	        }
	        yh = !1;
	      }
	      xh = 0;
	      T$1 = S$1 = R$1 = null;
	      zh = !1;
	      pj.current = null;
	      if (null === c || null === c.return) {
	        V$1 = 1;
	        sj = b;
	        Y = null;
	        break;
	      }
	      a: {
	        var f = a,
	          g = c.return,
	          h = c,
	          k = b;
	        b = W$1;
	        h.flags |= 2048;
	        h.firstEffect = h.lastEffect = null;
	        if (null !== k && "object" === typeof k && "function" === typeof k.then) {
	          var l = k;
	          if (0 === (h.mode & 2)) {
	            var n = h.alternate;
	            n ? (h.updateQueue = n.updateQueue, h.memoizedState = n.memoizedState, h.lanes = n.lanes) : (h.updateQueue = null, h.memoizedState = null);
	          }
	          var A = 0 !== (P$1.current & 1),
	            p = g;
	          do {
	            var C;
	            if (C = 13 === p.tag) {
	              var x = p.memoizedState;
	              if (null !== x) C = null !== x.dehydrated ? !0 : !1;else {
	                var w = p.memoizedProps;
	                C = void 0 === w.fallback ? !1 : !0 !== w.unstable_avoidThisFallback ? !0 : A ? !1 : !0;
	              }
	            }
	            if (C) {
	              var z = p.updateQueue;
	              if (null === z) {
	                var u = new Set();
	                u.add(l);
	                p.updateQueue = u;
	              } else z.add(l);
	              if (0 === (p.mode & 2)) {
	                p.flags |= 64;
	                h.flags |= 16384;
	                h.flags &= -2981;
	                if (1 === h.tag) if (null === h.alternate) h.tag = 17;else {
	                  var t = zg(-1, 1);
	                  t.tag = 2;
	                  Ag(h, t);
	                }
	                h.lanes |= 1;
	                break a;
	              }
	              k = void 0;
	              h = b;
	              var q = f.pingCache;
	              null === q ? (q = f.pingCache = new Oi(), k = new Set(), q.set(l, k)) : (k = q.get(l), void 0 === k && (k = new Set(), q.set(l, k)));
	              if (!k.has(h)) {
	                k.add(h);
	                var v = Yj.bind(null, f, l, h);
	                l.then(v, v);
	              }
	              p.flags |= 4096;
	              p.lanes = b;
	              break a;
	            }
	            p = p.return;
	          } while (null !== p);
	          k = Error((Ra(h.type) || "A React component") + " suspended while rendering, but no fallback UI was specified.\n\nAdd a <Suspense fallback=...> component higher in the tree to provide a loading indicator or placeholder to display.");
	        }
	        5 !== V$1 && (V$1 = 2);
	        k = Mi(k, h);
	        p = g;
	        do {
	          switch (p.tag) {
	            case 3:
	              f = k;
	              p.flags |= 4096;
	              b &= -b;
	              p.lanes |= b;
	              var J = Pi(p, f, b);
	              Bg(p, J);
	              break a;
	            case 1:
	              f = k;
	              var K = p.type,
	                Q = p.stateNode;
	              if (0 === (p.flags & 64) && ("function" === typeof K.getDerivedStateFromError || null !== Q && "function" === typeof Q.componentDidCatch && (null === Ti || !Ti.has(Q)))) {
	                p.flags |= 4096;
	                b &= -b;
	                p.lanes |= b;
	                var L = Si(p, f, b);
	                Bg(p, L);
	                break a;
	              }
	          }
	          p = p.return;
	        } while (null !== p);
	      }
	      Zj(c);
	    } catch (va) {
	      b = va;
	      Y === c && null !== c && (Y = c = c.return);
	      continue;
	    }
	    break;
	  } while (1);
	}
	function Pj() {
	  var a = oj.current;
	  oj.current = Gh;
	  return null === a ? Gh : a;
	}
	function Tj(a, b) {
	  var c = X$1;
	  X$1 |= 16;
	  var d = Pj();
	  U$1 === a && W$1 === b || Qj(a, b);
	  do try {
	    ak();
	    break;
	  } catch (e) {
	    Sj(a, e);
	  } while (1);
	  qg();
	  X$1 = c;
	  oj.current = d;
	  if (null !== Y) throw Error(y$2(261));
	  U$1 = null;
	  W$1 = 0;
	  return V$1;
	}
	function ak() {
	  for (; null !== Y;) bk(Y);
	}
	function Rj() {
	  for (; null !== Y && !Qf();) bk(Y);
	}
	function bk(a) {
	  var b = ck(a.alternate, a, qj);
	  a.memoizedProps = a.pendingProps;
	  null === b ? Zj(a) : Y = b;
	  pj.current = null;
	}
	function Zj(a) {
	  var b = a;
	  do {
	    var c = b.alternate;
	    a = b.return;
	    if (0 === (b.flags & 2048)) {
	      c = Gi(c, b, qj);
	      if (null !== c) {
	        Y = c;
	        return;
	      }
	      c = b;
	      if (24 !== c.tag && 23 !== c.tag || null === c.memoizedState || 0 !== (qj & 1073741824) || 0 === (c.mode & 4)) {
	        for (var d = 0, e = c.child; null !== e;) d |= e.lanes | e.childLanes, e = e.sibling;
	        c.childLanes = d;
	      }
	      null !== a && 0 === (a.flags & 2048) && (null === a.firstEffect && (a.firstEffect = b.firstEffect), null !== b.lastEffect && (null !== a.lastEffect && (a.lastEffect.nextEffect = b.firstEffect), a.lastEffect = b.lastEffect), 1 < b.flags && (null !== a.lastEffect ? a.lastEffect.nextEffect = b : a.firstEffect = b, a.lastEffect = b));
	    } else {
	      c = Li(b);
	      if (null !== c) {
	        c.flags &= 2047;
	        Y = c;
	        return;
	      }
	      null !== a && (a.firstEffect = a.lastEffect = null, a.flags |= 2048);
	    }
	    b = b.sibling;
	    if (null !== b) {
	      Y = b;
	      return;
	    }
	    Y = b = a;
	  } while (null !== b);
	  0 === V$1 && (V$1 = 5);
	}
	function Uj(a) {
	  var b = eg();
	  gg(99, dk.bind(null, a, b));
	  return null;
	}
	function dk(a, b) {
	  do Oj(); while (null !== yj);
	  if (0 !== (X$1 & 48)) throw Error(y$2(327));
	  var c = a.finishedWork;
	  if (null === c) return null;
	  a.finishedWork = null;
	  a.finishedLanes = 0;
	  if (c === a.current) throw Error(y$2(177));
	  a.callbackNode = null;
	  var d = c.lanes | c.childLanes,
	    e = d,
	    f = a.pendingLanes & ~e;
	  a.pendingLanes = e;
	  a.suspendedLanes = 0;
	  a.pingedLanes = 0;
	  a.expiredLanes &= e;
	  a.mutableReadLanes &= e;
	  a.entangledLanes &= e;
	  e = a.entanglements;
	  for (var g = a.eventTimes, h = a.expirationTimes; 0 < f;) {
	    var k = 31 - Vc(f),
	      l = 1 << k;
	    e[k] = 0;
	    g[k] = -1;
	    h[k] = -1;
	    f &= ~l;
	  }
	  null !== Cj && 0 === (d & 24) && Cj.has(a) && Cj.delete(a);
	  a === U$1 && (Y = U$1 = null, W$1 = 0);
	  1 < c.flags ? null !== c.lastEffect ? (c.lastEffect.nextEffect = c, d = c.firstEffect) : d = c : d = c.firstEffect;
	  if (null !== d) {
	    e = X$1;
	    X$1 |= 32;
	    pj.current = null;
	    kf = fd;
	    g = Ne();
	    if (Oe(g)) {
	      if ("selectionStart" in g) h = {
	        start: g.selectionStart,
	        end: g.selectionEnd
	      };else a: if (h = (h = g.ownerDocument) && h.defaultView || window, (l = h.getSelection && h.getSelection()) && 0 !== l.rangeCount) {
	        h = l.anchorNode;
	        f = l.anchorOffset;
	        k = l.focusNode;
	        l = l.focusOffset;
	        try {
	          h.nodeType, k.nodeType;
	        } catch (va) {
	          h = null;
	          break a;
	        }
	        var n = 0,
	          A = -1,
	          p = -1,
	          C = 0,
	          x = 0,
	          w = g,
	          z = null;
	        b: for (;;) {
	          for (var u;;) {
	            w !== h || 0 !== f && 3 !== w.nodeType || (A = n + f);
	            w !== k || 0 !== l && 3 !== w.nodeType || (p = n + l);
	            3 === w.nodeType && (n += w.nodeValue.length);
	            if (null === (u = w.firstChild)) break;
	            z = w;
	            w = u;
	          }
	          for (;;) {
	            if (w === g) break b;
	            z === h && ++C === f && (A = n);
	            z === k && ++x === l && (p = n);
	            if (null !== (u = w.nextSibling)) break;
	            w = z;
	            z = w.parentNode;
	          }
	          w = u;
	        }
	        h = -1 === A || -1 === p ? null : {
	          start: A,
	          end: p
	        };
	      } else h = null;
	      h = h || {
	        start: 0,
	        end: 0
	      };
	    } else h = null;
	    lf = {
	      focusedElem: g,
	      selectionRange: h
	    };
	    fd = !1;
	    Ij = null;
	    Jj = !1;
	    Z$1 = d;
	    do try {
	      ek();
	    } catch (va) {
	      if (null === Z$1) throw Error(y$2(330));
	      Wi(Z$1, va);
	      Z$1 = Z$1.nextEffect;
	    } while (null !== Z$1);
	    Ij = null;
	    Z$1 = d;
	    do try {
	      for (g = a; null !== Z$1;) {
	        var t = Z$1.flags;
	        t & 16 && pb(Z$1.stateNode, "");
	        if (t & 128) {
	          var q = Z$1.alternate;
	          if (null !== q) {
	            var v = q.ref;
	            null !== v && ("function" === typeof v ? v(null) : v.current = null);
	          }
	        }
	        switch (t & 1038) {
	          case 2:
	            fj(Z$1);
	            Z$1.flags &= -3;
	            break;
	          case 6:
	            fj(Z$1);
	            Z$1.flags &= -3;
	            ij(Z$1.alternate, Z$1);
	            break;
	          case 1024:
	            Z$1.flags &= -1025;
	            break;
	          case 1028:
	            Z$1.flags &= -1025;
	            ij(Z$1.alternate, Z$1);
	            break;
	          case 4:
	            ij(Z$1.alternate, Z$1);
	            break;
	          case 8:
	            h = Z$1;
	            cj(g, h);
	            var J = h.alternate;
	            dj(h);
	            null !== J && dj(J);
	        }
	        Z$1 = Z$1.nextEffect;
	      }
	    } catch (va) {
	      if (null === Z$1) throw Error(y$2(330));
	      Wi(Z$1, va);
	      Z$1 = Z$1.nextEffect;
	    } while (null !== Z$1);
	    v = lf;
	    q = Ne();
	    t = v.focusedElem;
	    g = v.selectionRange;
	    if (q !== t && t && t.ownerDocument && Me(t.ownerDocument.documentElement, t)) {
	      null !== g && Oe(t) && (q = g.start, v = g.end, void 0 === v && (v = q), "selectionStart" in t ? (t.selectionStart = q, t.selectionEnd = Math.min(v, t.value.length)) : (v = (q = t.ownerDocument || document) && q.defaultView || window, v.getSelection && (v = v.getSelection(), h = t.textContent.length, J = Math.min(g.start, h), g = void 0 === g.end ? J : Math.min(g.end, h), !v.extend && J > g && (h = g, g = J, J = h), h = Le(t, J), f = Le(t, g), h && f && (1 !== v.rangeCount || v.anchorNode !== h.node || v.anchorOffset !== h.offset || v.focusNode !== f.node || v.focusOffset !== f.offset) && (q = q.createRange(), q.setStart(h.node, h.offset), v.removeAllRanges(), J > g ? (v.addRange(q), v.extend(f.node, f.offset)) : (q.setEnd(f.node, f.offset), v.addRange(q))))));
	      q = [];
	      for (v = t; v = v.parentNode;) 1 === v.nodeType && q.push({
	        element: v,
	        left: v.scrollLeft,
	        top: v.scrollTop
	      });
	      "function" === typeof t.focus && t.focus();
	      for (t = 0; t < q.length; t++) v = q[t], v.element.scrollLeft = v.left, v.element.scrollTop = v.top;
	    }
	    fd = !!kf;
	    lf = kf = null;
	    a.current = c;
	    Z$1 = d;
	    do try {
	      for (t = a; null !== Z$1;) {
	        var K = Z$1.flags;
	        K & 36 && Yi(t, Z$1.alternate, Z$1);
	        if (K & 128) {
	          q = void 0;
	          var Q = Z$1.ref;
	          if (null !== Q) {
	            var L = Z$1.stateNode;
	            switch (Z$1.tag) {
	              case 5:
	                q = L;
	                break;
	              default:
	                q = L;
	            }
	            "function" === typeof Q ? Q(q) : Q.current = q;
	          }
	        }
	        Z$1 = Z$1.nextEffect;
	      }
	    } catch (va) {
	      if (null === Z$1) throw Error(y$2(330));
	      Wi(Z$1, va);
	      Z$1 = Z$1.nextEffect;
	    } while (null !== Z$1);
	    Z$1 = null;
	    $f();
	    X$1 = e;
	  } else a.current = c;
	  if (xj) xj = !1, yj = a, zj = b;else for (Z$1 = d; null !== Z$1;) b = Z$1.nextEffect, Z$1.nextEffect = null, Z$1.flags & 8 && (K = Z$1, K.sibling = null, K.stateNode = null), Z$1 = b;
	  d = a.pendingLanes;
	  0 === d && (Ti = null);
	  1 === d ? a === Ej ? Dj++ : (Dj = 0, Ej = a) : Dj = 0;
	  c = c.stateNode;
	  if (Mf && "function" === typeof Mf.onCommitFiberRoot) try {
	    Mf.onCommitFiberRoot(Lf, c, void 0, 64 === (c.current.flags & 64));
	  } catch (va) {}
	  Mj(a, O$1());
	  if (Qi) throw Qi = !1, a = Ri, Ri = null, a;
	  if (0 !== (X$1 & 8)) return null;
	  ig();
	  return null;
	}
	function ek() {
	  for (; null !== Z$1;) {
	    var a = Z$1.alternate;
	    Jj || null === Ij || (0 !== (Z$1.flags & 8) ? dc(Z$1, Ij) && (Jj = !0) : 13 === Z$1.tag && mj(a, Z$1) && dc(Z$1, Ij) && (Jj = !0));
	    var b = Z$1.flags;
	    0 !== (b & 256) && Xi(a, Z$1);
	    0 === (b & 512) || xj || (xj = !0, hg(97, function () {
	      Oj();
	      return null;
	    }));
	    Z$1 = Z$1.nextEffect;
	  }
	}
	function Oj() {
	  if (90 !== zj) {
	    var a = 97 < zj ? 97 : zj;
	    zj = 90;
	    return gg(a, fk);
	  }
	  return !1;
	}
	function $i(a, b) {
	  Aj.push(b, a);
	  xj || (xj = !0, hg(97, function () {
	    Oj();
	    return null;
	  }));
	}
	function Zi(a, b) {
	  Bj.push(b, a);
	  xj || (xj = !0, hg(97, function () {
	    Oj();
	    return null;
	  }));
	}
	function fk() {
	  if (null === yj) return !1;
	  var a = yj;
	  yj = null;
	  if (0 !== (X$1 & 48)) throw Error(y$2(331));
	  var b = X$1;
	  X$1 |= 32;
	  var c = Bj;
	  Bj = [];
	  for (var d = 0; d < c.length; d += 2) {
	    var e = c[d],
	      f = c[d + 1],
	      g = e.destroy;
	    e.destroy = void 0;
	    if ("function" === typeof g) try {
	      g();
	    } catch (k) {
	      if (null === f) throw Error(y$2(330));
	      Wi(f, k);
	    }
	  }
	  c = Aj;
	  Aj = [];
	  for (d = 0; d < c.length; d += 2) {
	    e = c[d];
	    f = c[d + 1];
	    try {
	      var h = e.create;
	      e.destroy = h();
	    } catch (k) {
	      if (null === f) throw Error(y$2(330));
	      Wi(f, k);
	    }
	  }
	  for (h = a.current.firstEffect; null !== h;) a = h.nextEffect, h.nextEffect = null, h.flags & 8 && (h.sibling = null, h.stateNode = null), h = a;
	  X$1 = b;
	  ig();
	  return !0;
	}
	function gk(a, b, c) {
	  b = Mi(c, b);
	  b = Pi(a, b, 1);
	  Ag(a, b);
	  b = Hg();
	  a = Kj(a, 1);
	  null !== a && ($c(a, 1, b), Mj(a, b));
	}
	function Wi(a, b) {
	  if (3 === a.tag) gk(a, a, b);else for (var c = a.return; null !== c;) {
	    if (3 === c.tag) {
	      gk(c, a, b);
	      break;
	    } else if (1 === c.tag) {
	      var d = c.stateNode;
	      if ("function" === typeof c.type.getDerivedStateFromError || "function" === typeof d.componentDidCatch && (null === Ti || !Ti.has(d))) {
	        a = Mi(b, a);
	        var e = Si(c, a, 1);
	        Ag(c, e);
	        e = Hg();
	        c = Kj(c, 1);
	        if (null !== c) $c(c, 1, e), Mj(c, e);else if ("function" === typeof d.componentDidCatch && (null === Ti || !Ti.has(d))) try {
	          d.componentDidCatch(b, a);
	        } catch (f) {}
	        break;
	      }
	    }
	    c = c.return;
	  }
	}
	function Yj(a, b, c) {
	  var d = a.pingCache;
	  null !== d && d.delete(b);
	  b = Hg();
	  a.pingedLanes |= a.suspendedLanes & c;
	  U$1 === a && (W$1 & c) === c && (4 === V$1 || 3 === V$1 && (W$1 & 62914560) === W$1 && 500 > O$1() - jj ? Qj(a, 0) : uj |= c);
	  Mj(a, b);
	}
	function lj(a, b) {
	  var c = a.stateNode;
	  null !== c && c.delete(b);
	  b = 0;
	  0 === b && (b = a.mode, 0 === (b & 2) ? b = 1 : 0 === (b & 4) ? b = 99 === eg() ? 1 : 2 : (0 === Gj && (Gj = tj), b = Yc(62914560 & ~Gj), 0 === b && (b = 4194304)));
	  c = Hg();
	  a = Kj(a, b);
	  null !== a && ($c(a, b, c), Mj(a, c));
	}
	var ck;
	ck = function (a, b, c) {
	  var d = b.lanes;
	  if (null !== a) {
	    if (a.memoizedProps !== b.pendingProps || N$1.current) ug = !0;else if (0 !== (c & d)) ug = 0 !== (a.flags & 16384) ? !0 : !1;else {
	      ug = !1;
	      switch (b.tag) {
	        case 3:
	          ri(b);
	          sh();
	          break;
	        case 5:
	          gh(b);
	          break;
	        case 1:
	          Ff(b.type) && Jf(b);
	          break;
	        case 4:
	          eh(b, b.stateNode.containerInfo);
	          break;
	        case 10:
	          d = b.memoizedProps.value;
	          var e = b.type._context;
	          I$1(mg, e._currentValue);
	          e._currentValue = d;
	          break;
	        case 13:
	          if (null !== b.memoizedState) {
	            if (0 !== (c & b.child.childLanes)) return ti(a, b, c);
	            I$1(P$1, P$1.current & 1);
	            b = hi(a, b, c);
	            return null !== b ? b.sibling : null;
	          }
	          I$1(P$1, P$1.current & 1);
	          break;
	        case 19:
	          d = 0 !== (c & b.childLanes);
	          if (0 !== (a.flags & 64)) {
	            if (d) return Ai(a, b, c);
	            b.flags |= 64;
	          }
	          e = b.memoizedState;
	          null !== e && (e.rendering = null, e.tail = null, e.lastEffect = null);
	          I$1(P$1, P$1.current);
	          if (d) break;else return null;
	        case 23:
	        case 24:
	          return b.lanes = 0, mi(a, b, c);
	      }
	      return hi(a, b, c);
	    }
	  } else ug = !1;
	  b.lanes = 0;
	  switch (b.tag) {
	    case 2:
	      d = b.type;
	      null !== a && (a.alternate = null, b.alternate = null, b.flags |= 2);
	      a = b.pendingProps;
	      e = Ef(b, M$1.current);
	      tg(b, c);
	      e = Ch(null, b, d, a, e, c);
	      b.flags |= 1;
	      if ("object" === typeof e && null !== e && "function" === typeof e.render && void 0 === e.$$typeof) {
	        b.tag = 1;
	        b.memoizedState = null;
	        b.updateQueue = null;
	        if (Ff(d)) {
	          var f = !0;
	          Jf(b);
	        } else f = !1;
	        b.memoizedState = null !== e.state && void 0 !== e.state ? e.state : null;
	        xg(b);
	        var g = d.getDerivedStateFromProps;
	        "function" === typeof g && Gg(b, d, g, a);
	        e.updater = Kg;
	        b.stateNode = e;
	        e._reactInternals = b;
	        Og(b, d, a, c);
	        b = qi(null, b, d, !0, f, c);
	      } else b.tag = 0, fi(null, b, e, c), b = b.child;
	      return b;
	    case 16:
	      e = b.elementType;
	      a: {
	        null !== a && (a.alternate = null, b.alternate = null, b.flags |= 2);
	        a = b.pendingProps;
	        f = e._init;
	        e = f(e._payload);
	        b.type = e;
	        f = b.tag = hk(e);
	        a = lg(e, a);
	        switch (f) {
	          case 0:
	            b = li(null, b, e, a, c);
	            break a;
	          case 1:
	            b = pi(null, b, e, a, c);
	            break a;
	          case 11:
	            b = gi(null, b, e, a, c);
	            break a;
	          case 14:
	            b = ii(null, b, e, lg(e.type, a), d, c);
	            break a;
	        }
	        throw Error(y$2(306, e, ""));
	      }
	      return b;
	    case 0:
	      return d = b.type, e = b.pendingProps, e = b.elementType === d ? e : lg(d, e), li(a, b, d, e, c);
	    case 1:
	      return d = b.type, e = b.pendingProps, e = b.elementType === d ? e : lg(d, e), pi(a, b, d, e, c);
	    case 3:
	      ri(b);
	      d = b.updateQueue;
	      if (null === a || null === d) throw Error(y$2(282));
	      d = b.pendingProps;
	      e = b.memoizedState;
	      e = null !== e ? e.element : null;
	      yg(a, b);
	      Cg(b, d, null, c);
	      d = b.memoizedState.element;
	      if (d === e) sh(), b = hi(a, b, c);else {
	        e = b.stateNode;
	        if (f = e.hydrate) kh = rf(b.stateNode.containerInfo.firstChild), jh = b, f = lh = !0;
	        if (f) {
	          a = e.mutableSourceEagerHydrationData;
	          if (null != a) for (e = 0; e < a.length; e += 2) f = a[e], f._workInProgressVersionPrimary = a[e + 1], th.push(f);
	          c = Zg(b, null, d, c);
	          for (b.child = c; c;) c.flags = c.flags & -3 | 1024, c = c.sibling;
	        } else fi(a, b, d, c), sh();
	        b = b.child;
	      }
	      return b;
	    case 5:
	      return gh(b), null === a && ph(b), d = b.type, e = b.pendingProps, f = null !== a ? a.memoizedProps : null, g = e.children, nf(d, e) ? g = null : null !== f && nf(d, f) && (b.flags |= 16), oi(a, b), fi(a, b, g, c), b.child;
	    case 6:
	      return null === a && ph(b), null;
	    case 13:
	      return ti(a, b, c);
	    case 4:
	      return eh(b, b.stateNode.containerInfo), d = b.pendingProps, null === a ? b.child = Yg(b, null, d, c) : fi(a, b, d, c), b.child;
	    case 11:
	      return d = b.type, e = b.pendingProps, e = b.elementType === d ? e : lg(d, e), gi(a, b, d, e, c);
	    case 7:
	      return fi(a, b, b.pendingProps, c), b.child;
	    case 8:
	      return fi(a, b, b.pendingProps.children, c), b.child;
	    case 12:
	      return fi(a, b, b.pendingProps.children, c), b.child;
	    case 10:
	      a: {
	        d = b.type._context;
	        e = b.pendingProps;
	        g = b.memoizedProps;
	        f = e.value;
	        var h = b.type._context;
	        I$1(mg, h._currentValue);
	        h._currentValue = f;
	        if (null !== g) if (h = g.value, f = He(h, f) ? 0 : ("function" === typeof d._calculateChangedBits ? d._calculateChangedBits(h, f) : 1073741823) | 0, 0 === f) {
	          if (g.children === e.children && !N$1.current) {
	            b = hi(a, b, c);
	            break a;
	          }
	        } else for (h = b.child, null !== h && (h.return = b); null !== h;) {
	          var k = h.dependencies;
	          if (null !== k) {
	            g = h.child;
	            for (var l = k.firstContext; null !== l;) {
	              if (l.context === d && 0 !== (l.observedBits & f)) {
	                1 === h.tag && (l = zg(-1, c & -c), l.tag = 2, Ag(h, l));
	                h.lanes |= c;
	                l = h.alternate;
	                null !== l && (l.lanes |= c);
	                sg(h.return, c);
	                k.lanes |= c;
	                break;
	              }
	              l = l.next;
	            }
	          } else g = 10 === h.tag ? h.type === b.type ? null : h.child : h.child;
	          if (null !== g) g.return = h;else for (g = h; null !== g;) {
	            if (g === b) {
	              g = null;
	              break;
	            }
	            h = g.sibling;
	            if (null !== h) {
	              h.return = g.return;
	              g = h;
	              break;
	            }
	            g = g.return;
	          }
	          h = g;
	        }
	        fi(a, b, e.children, c);
	        b = b.child;
	      }
	      return b;
	    case 9:
	      return e = b.type, f = b.pendingProps, d = f.children, tg(b, c), e = vg(e, f.unstable_observedBits), d = d(e), b.flags |= 1, fi(a, b, d, c), b.child;
	    case 14:
	      return e = b.type, f = lg(e, b.pendingProps), f = lg(e.type, f), ii(a, b, e, f, d, c);
	    case 15:
	      return ki(a, b, b.type, b.pendingProps, d, c);
	    case 17:
	      return d = b.type, e = b.pendingProps, e = b.elementType === d ? e : lg(d, e), null !== a && (a.alternate = null, b.alternate = null, b.flags |= 2), b.tag = 1, Ff(d) ? (a = !0, Jf(b)) : a = !1, tg(b, c), Mg(b, d, e), Og(b, d, e, c), qi(null, b, d, !0, a, c);
	    case 19:
	      return Ai(a, b, c);
	    case 23:
	      return mi(a, b, c);
	    case 24:
	      return mi(a, b, c);
	  }
	  throw Error(y$2(156, b.tag));
	};
	function ik(a, b, c, d) {
	  this.tag = a;
	  this.key = c;
	  this.sibling = this.child = this.return = this.stateNode = this.type = this.elementType = null;
	  this.index = 0;
	  this.ref = null;
	  this.pendingProps = b;
	  this.dependencies = this.memoizedState = this.updateQueue = this.memoizedProps = null;
	  this.mode = d;
	  this.flags = 0;
	  this.lastEffect = this.firstEffect = this.nextEffect = null;
	  this.childLanes = this.lanes = 0;
	  this.alternate = null;
	}
	function nh(a, b, c, d) {
	  return new ik(a, b, c, d);
	}
	function ji(a) {
	  a = a.prototype;
	  return !(!a || !a.isReactComponent);
	}
	function hk(a) {
	  if ("function" === typeof a) return ji(a) ? 1 : 0;
	  if (void 0 !== a && null !== a) {
	    a = a.$$typeof;
	    if (a === Aa) return 11;
	    if (a === Da) return 14;
	  }
	  return 2;
	}
	function Tg(a, b) {
	  var c = a.alternate;
	  null === c ? (c = nh(a.tag, b, a.key, a.mode), c.elementType = a.elementType, c.type = a.type, c.stateNode = a.stateNode, c.alternate = a, a.alternate = c) : (c.pendingProps = b, c.type = a.type, c.flags = 0, c.nextEffect = null, c.firstEffect = null, c.lastEffect = null);
	  c.childLanes = a.childLanes;
	  c.lanes = a.lanes;
	  c.child = a.child;
	  c.memoizedProps = a.memoizedProps;
	  c.memoizedState = a.memoizedState;
	  c.updateQueue = a.updateQueue;
	  b = a.dependencies;
	  c.dependencies = null === b ? null : {
	    lanes: b.lanes,
	    firstContext: b.firstContext
	  };
	  c.sibling = a.sibling;
	  c.index = a.index;
	  c.ref = a.ref;
	  return c;
	}
	function Vg(a, b, c, d, e, f) {
	  var g = 2;
	  d = a;
	  if ("function" === typeof a) ji(a) && (g = 1);else if ("string" === typeof a) g = 5;else a: switch (a) {
	    case ua:
	      return Xg(c.children, e, f, b);
	    case Ha:
	      g = 8;
	      e |= 16;
	      break;
	    case wa:
	      g = 8;
	      e |= 1;
	      break;
	    case xa:
	      return a = nh(12, c, b, e | 8), a.elementType = xa, a.type = xa, a.lanes = f, a;
	    case Ba:
	      return a = nh(13, c, b, e), a.type = Ba, a.elementType = Ba, a.lanes = f, a;
	    case Ca:
	      return a = nh(19, c, b, e), a.elementType = Ca, a.lanes = f, a;
	    case Ia:
	      return vi(c, e, f, b);
	    case Ja:
	      return a = nh(24, c, b, e), a.elementType = Ja, a.lanes = f, a;
	    default:
	      if ("object" === typeof a && null !== a) switch (a.$$typeof) {
	        case ya:
	          g = 10;
	          break a;
	        case za:
	          g = 9;
	          break a;
	        case Aa:
	          g = 11;
	          break a;
	        case Da:
	          g = 14;
	          break a;
	        case Ea:
	          g = 16;
	          d = null;
	          break a;
	        case Fa:
	          g = 22;
	          break a;
	      }
	      throw Error(y$2(130, null == a ? a : typeof a, ""));
	  }
	  b = nh(g, c, b, e);
	  b.elementType = a;
	  b.type = d;
	  b.lanes = f;
	  return b;
	}
	function Xg(a, b, c, d) {
	  a = nh(7, a, d, b);
	  a.lanes = c;
	  return a;
	}
	function vi(a, b, c, d) {
	  a = nh(23, a, d, b);
	  a.elementType = Ia;
	  a.lanes = c;
	  return a;
	}
	function Ug(a, b, c) {
	  a = nh(6, a, null, b);
	  a.lanes = c;
	  return a;
	}
	function Wg(a, b, c) {
	  b = nh(4, null !== a.children ? a.children : [], a.key, b);
	  b.lanes = c;
	  b.stateNode = {
	    containerInfo: a.containerInfo,
	    pendingChildren: null,
	    implementation: a.implementation
	  };
	  return b;
	}
	function jk(a, b, c) {
	  this.tag = b;
	  this.containerInfo = a;
	  this.finishedWork = this.pingCache = this.current = this.pendingChildren = null;
	  this.timeoutHandle = -1;
	  this.pendingContext = this.context = null;
	  this.hydrate = c;
	  this.callbackNode = null;
	  this.callbackPriority = 0;
	  this.eventTimes = Zc(0);
	  this.expirationTimes = Zc(-1);
	  this.entangledLanes = this.finishedLanes = this.mutableReadLanes = this.expiredLanes = this.pingedLanes = this.suspendedLanes = this.pendingLanes = 0;
	  this.entanglements = Zc(0);
	  this.mutableSourceEagerHydrationData = null;
	}
	function kk(a, b, c) {
	  var d = 3 < arguments.length && void 0 !== arguments[3] ? arguments[3] : null;
	  return {
	    $$typeof: ta,
	    key: null == d ? null : "" + d,
	    children: a,
	    containerInfo: b,
	    implementation: c
	  };
	}
	function lk(a, b, c, d) {
	  var e = b.current,
	    f = Hg(),
	    g = Ig(e);
	  a: if (c) {
	    c = c._reactInternals;
	    b: {
	      if (Zb(c) !== c || 1 !== c.tag) throw Error(y$2(170));
	      var h = c;
	      do {
	        switch (h.tag) {
	          case 3:
	            h = h.stateNode.context;
	            break b;
	          case 1:
	            if (Ff(h.type)) {
	              h = h.stateNode.__reactInternalMemoizedMergedChildContext;
	              break b;
	            }
	        }
	        h = h.return;
	      } while (null !== h);
	      throw Error(y$2(171));
	    }
	    if (1 === c.tag) {
	      var k = c.type;
	      if (Ff(k)) {
	        c = If(c, k, h);
	        break a;
	      }
	    }
	    c = h;
	  } else c = Cf;
	  null === b.context ? b.context = c : b.pendingContext = c;
	  b = zg(f, g);
	  b.payload = {
	    element: a
	  };
	  d = void 0 === d ? null : d;
	  null !== d && (b.callback = d);
	  Ag(e, b);
	  Jg(e, g, f);
	  return g;
	}
	function mk(a) {
	  a = a.current;
	  if (!a.child) return null;
	  switch (a.child.tag) {
	    case 5:
	      return a.child.stateNode;
	    default:
	      return a.child.stateNode;
	  }
	}
	function nk(a, b) {
	  a = a.memoizedState;
	  if (null !== a && null !== a.dehydrated) {
	    var c = a.retryLane;
	    a.retryLane = 0 !== c && c < b ? c : b;
	  }
	}
	function ok(a, b) {
	  nk(a, b);
	  (a = a.alternate) && nk(a, b);
	}
	function pk() {
	  return null;
	}
	function qk(a, b, c) {
	  var d = null != c && null != c.hydrationOptions && c.hydrationOptions.mutableSources || null;
	  c = new jk(a, b, null != c && !0 === c.hydrate);
	  b = nh(3, null, null, 2 === b ? 7 : 1 === b ? 3 : 0);
	  c.current = b;
	  b.stateNode = c;
	  xg(b);
	  a[ff] = c.current;
	  cf(8 === a.nodeType ? a.parentNode : a);
	  if (d) for (a = 0; a < d.length; a++) {
	    b = d[a];
	    var e = b._getVersion;
	    e = e(b._source);
	    null == c.mutableSourceEagerHydrationData ? c.mutableSourceEagerHydrationData = [b, e] : c.mutableSourceEagerHydrationData.push(b, e);
	  }
	  this._internalRoot = c;
	}
	qk.prototype.render = function (a) {
	  lk(a, this._internalRoot, null, null);
	};
	qk.prototype.unmount = function () {
	  var a = this._internalRoot,
	    b = a.containerInfo;
	  lk(null, a, null, function () {
	    b[ff] = null;
	  });
	};
	function rk(a) {
	  return !(!a || 1 !== a.nodeType && 9 !== a.nodeType && 11 !== a.nodeType && (8 !== a.nodeType || " react-mount-point-unstable " !== a.nodeValue));
	}
	function sk(a, b) {
	  b || (b = a ? 9 === a.nodeType ? a.documentElement : a.firstChild : null, b = !(!b || 1 !== b.nodeType || !b.hasAttribute("data-reactroot")));
	  if (!b) for (var c; c = a.lastChild;) a.removeChild(c);
	  return new qk(a, 0, b ? {
	    hydrate: !0
	  } : void 0);
	}
	function tk(a, b, c, d, e) {
	  var f = c._reactRootContainer;
	  if (f) {
	    var g = f._internalRoot;
	    if ("function" === typeof e) {
	      var h = e;
	      e = function () {
	        var a = mk(g);
	        h.call(a);
	      };
	    }
	    lk(b, g, a, e);
	  } else {
	    f = c._reactRootContainer = sk(c, d);
	    g = f._internalRoot;
	    if ("function" === typeof e) {
	      var k = e;
	      e = function () {
	        var a = mk(g);
	        k.call(a);
	      };
	    }
	    Xj(function () {
	      lk(b, g, a, e);
	    });
	  }
	  return mk(g);
	}
	ec = function (a) {
	  if (13 === a.tag) {
	    var b = Hg();
	    Jg(a, 4, b);
	    ok(a, 4);
	  }
	};
	fc = function (a) {
	  if (13 === a.tag) {
	    var b = Hg();
	    Jg(a, 67108864, b);
	    ok(a, 67108864);
	  }
	};
	gc = function (a) {
	  if (13 === a.tag) {
	    var b = Hg(),
	      c = Ig(a);
	    Jg(a, c, b);
	    ok(a, c);
	  }
	};
	hc = function (a, b) {
	  return b();
	};
	yb = function (a, b, c) {
	  switch (b) {
	    case "input":
	      ab(a, c);
	      b = c.name;
	      if ("radio" === c.type && null != b) {
	        for (c = a; c.parentNode;) c = c.parentNode;
	        c = c.querySelectorAll("input[name=" + JSON.stringify("" + b) + '][type="radio"]');
	        for (b = 0; b < c.length; b++) {
	          var d = c[b];
	          if (d !== a && d.form === a.form) {
	            var e = Db(d);
	            if (!e) throw Error(y$2(90));
	            Wa(d);
	            ab(d, e);
	          }
	        }
	      }
	      break;
	    case "textarea":
	      ib(a, c);
	      break;
	    case "select":
	      b = c.value, null != b && fb(a, !!c.multiple, b, !1);
	  }
	};
	Gb = Wj;
	Hb = function (a, b, c, d, e) {
	  var f = X$1;
	  X$1 |= 4;
	  try {
	    return gg(98, a.bind(null, b, c, d, e));
	  } finally {
	    X$1 = f, 0 === X$1 && (wj(), ig());
	  }
	};
	Ib = function () {
	  0 === (X$1 & 49) && (Vj(), Oj());
	};
	Jb = function (a, b) {
	  var c = X$1;
	  X$1 |= 2;
	  try {
	    return a(b);
	  } finally {
	    X$1 = c, 0 === X$1 && (wj(), ig());
	  }
	};
	function uk(a, b) {
	  var c = 2 < arguments.length && void 0 !== arguments[2] ? arguments[2] : null;
	  if (!rk(b)) throw Error(y$2(200));
	  return kk(a, b, null, c);
	}
	var vk = {
	    Events: [Cb, ue$1, Db, Eb, Fb, Oj, {
	      current: !1
	    }]
	  },
	  wk = {
	    findFiberByHostInstance: wc,
	    bundleType: 0,
	    version: "17.0.2",
	    rendererPackageName: "react-dom"
	  };
	var xk = {
	  bundleType: wk.bundleType,
	  version: wk.version,
	  rendererPackageName: wk.rendererPackageName,
	  rendererConfig: wk.rendererConfig,
	  overrideHookState: null,
	  overrideHookStateDeletePath: null,
	  overrideHookStateRenamePath: null,
	  overrideProps: null,
	  overridePropsDeletePath: null,
	  overridePropsRenamePath: null,
	  setSuspenseHandler: null,
	  scheduleUpdate: null,
	  currentDispatcherRef: ra.ReactCurrentDispatcher,
	  findHostInstanceByFiber: function (a) {
	    a = cc(a);
	    return null === a ? null : a.stateNode;
	  },
	  findFiberByHostInstance: wk.findFiberByHostInstance || pk,
	  findHostInstancesForRefresh: null,
	  scheduleRefresh: null,
	  scheduleRoot: null,
	  setRefreshHandler: null,
	  getCurrentFiber: null
	};
	if ("undefined" !== typeof __REACT_DEVTOOLS_GLOBAL_HOOK__) {
	  var yk = __REACT_DEVTOOLS_GLOBAL_HOOK__;
	  if (!yk.isDisabled && yk.supportsFiber) try {
	    Lf = yk.inject(xk), Mf = yk;
	  } catch (a) {}
	}
	var __SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED = vk;
	var createPortal = uk;
	var findDOMNode = function (a) {
	  if (null == a) return null;
	  if (1 === a.nodeType) return a;
	  var b = a._reactInternals;
	  if (void 0 === b) {
	    if ("function" === typeof a.render) throw Error(y$2(188));
	    throw Error(y$2(268, Object.keys(a)));
	  }
	  a = cc(b);
	  a = null === a ? null : a.stateNode;
	  return a;
	};
	var flushSync = function (a, b) {
	  var c = X$1;
	  if (0 !== (c & 48)) return a(b);
	  X$1 |= 1;
	  try {
	    if (a) return gg(99, a.bind(null, b));
	  } finally {
	    X$1 = c, ig();
	  }
	};
	var hydrate = function (a, b, c) {
	  if (!rk(b)) throw Error(y$2(200));
	  return tk(null, a, b, !0, c);
	};
	var render$1 = function (a, b, c) {
	  if (!rk(b)) throw Error(y$2(200));
	  return tk(null, a, b, !1, c);
	};
	var unmountComponentAtNode = function (a) {
	  if (!rk(a)) throw Error(y$2(40));
	  return a._reactRootContainer ? (Xj(function () {
	    tk(null, null, a, !1, function () {
	      a._reactRootContainer = null;
	      a[ff] = null;
	    });
	  }), !0) : !1;
	};
	var unstable_batchedUpdates = Wj;
	var unstable_createPortal = function (a, b) {
	  return uk(a, b, 2 < arguments.length && void 0 !== arguments[2] ? arguments[2] : null);
	};
	var unstable_renderSubtreeIntoContainer = function (a, b, c, d) {
	  if (!rk(c)) throw Error(y$2(200));
	  if (null == a || void 0 === a._reactInternals) throw Error(y$2(38));
	  return tk(a, b, c, !1, d);
	};
	var version = "17.0.2";
	var reactDom_production_min = {
	  __SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED: __SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED,
	  createPortal: createPortal,
	  findDOMNode: findDOMNode,
	  flushSync: flushSync,
	  hydrate: hydrate,
	  render: render$1,
	  unmountComponentAtNode: unmountComponentAtNode,
	  unstable_batchedUpdates: unstable_batchedUpdates,
	  unstable_createPortal: unstable_createPortal,
	  unstable_renderSubtreeIntoContainer: unstable_renderSubtreeIntoContainer,
	  version: version
	};

	/** @license React v0.20.2
	 * scheduler-tracing.production.min.js
	 *
	 * Copyright (c) Facebook, Inc. and its affiliates.
	 *
	 * This source code is licensed under the MIT license found in the
	 * LICENSE file in the root directory of this source tree.
	 */

	var b$1 = 0;
	var __interactionsRef = null;
	var __subscriberRef = null;
	var unstable_clear = function (a) {
	  return a();
	};
	var unstable_getCurrent = function () {
	  return null;
	};
	var unstable_getThreadID = function () {
	  return ++b$1;
	};
	var unstable_subscribe = function () {};
	var unstable_trace = function (a, d, c) {
	  return c();
	};
	var unstable_unsubscribe = function () {};
	var unstable_wrap = function (a) {
	  return a;
	};
	var schedulerTracing_production_min = {
	  __interactionsRef: __interactionsRef,
	  __subscriberRef: __subscriberRef,
	  unstable_clear: unstable_clear,
	  unstable_getCurrent: unstable_getCurrent,
	  unstable_getThreadID: unstable_getThreadID,
	  unstable_subscribe: unstable_subscribe,
	  unstable_trace: unstable_trace,
	  unstable_unsubscribe: unstable_unsubscribe,
	  unstable_wrap: unstable_wrap
	};

	createCommonjsModule(function (module, exports) {
	});

	createCommonjsModule(function (module) {

	  {
	    module.exports = schedulerTracing_production_min;
	  }
	});

	createCommonjsModule(function (module, exports) {
	});

	var reactDom = createCommonjsModule(function (module) {

	  function checkDCE() {
	    /* global __REACT_DEVTOOLS_GLOBAL_HOOK__ */
	    if (typeof __REACT_DEVTOOLS_GLOBAL_HOOK__ === 'undefined' || typeof __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE !== 'function') {
	      return;
	    }
	    try {
	      // Verify that the code above has been dead code eliminated (DCE'd).
	      __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE(checkDCE);
	    } catch (err) {
	      // DevTools shouldn't crash React, no matter what.
	      // We should still report in case we break this code.
	      console.error(err);
	    }
	  }
	  {
	    // DCE check should happen before ReactDOM bundle executes so that
	    // DevTools can report bad minification during injection.
	    checkDCE();
	    module.exports = reactDom_production_min;
	  }
	});

	var ReactDOM = /*#__PURE__*/_mergeNamespaces({
		__proto__: null,
		'default': reactDom
	}, [reactDom]);

	// We currently assume that these two elements will be found.
	// Might be worth implementing checking in the future.

	let reactMount = document.getElementById('MSFS_REACT_MOUNT');

	/**
	 * Returns the render target which React mounts onto
	 */
	const getRenderTarget = () => reactMount;

	/**
	 * Returns the root element which receives `update` events
	 */
	const getRootElement = () => {
	  var _reactMount;
	  if ((_reactMount = reactMount) !== null && _reactMount !== void 0 && _reactMount.parentElement) {
	    return reactMount.parentElement;
	  }
	  throw new Error('Could not find rootElement');
	};

	var _typeof_1 = createCommonjsModule(function (module) {
	  function _typeof(o) {
	    "@babel/helpers - typeof";

	    return module.exports = _typeof = "function" == typeof Symbol && "symbol" == typeof Symbol.iterator ? function (o) {
	      return typeof o;
	    } : function (o) {
	      return o && "function" == typeof Symbol && o.constructor === Symbol && o !== Symbol.prototype ? "symbol" : typeof o;
	    }, module.exports.__esModule = true, module.exports["default"] = module.exports, _typeof(o);
	  }
	  module.exports = _typeof, module.exports.__esModule = true, module.exports["default"] = module.exports;
	});

	var toPrimitive_1 = createCommonjsModule(function (module) {
	  var _typeof = _typeof_1["default"];
	  function toPrimitive(t, r) {
	    if ("object" != _typeof(t) || !t) return t;
	    var e = t[Symbol.toPrimitive];
	    if (void 0 !== e) {
	      var i = e.call(t, r || "default");
	      if ("object" != _typeof(i)) return i;
	      throw new TypeError("@@toPrimitive must return a primitive value.");
	    }
	    return ("string" === r ? String : Number)(t);
	  }
	  module.exports = toPrimitive, module.exports.__esModule = true, module.exports["default"] = module.exports;
	});

	var toPropertyKey_1 = createCommonjsModule(function (module) {
	  var _typeof = _typeof_1["default"];
	  function toPropertyKey(t) {
	    var i = toPrimitive_1(t, "string");
	    return "symbol" == _typeof(i) ? i : i + "";
	  }
	  module.exports = toPropertyKey, module.exports.__esModule = true, module.exports["default"] = module.exports;
	});

	var defineProperty = createCommonjsModule(function (module) {
	  function _defineProperty(e, r, t) {
	    return (r = toPropertyKey_1(r)) in e ? Object.defineProperty(e, r, {
	      value: t,
	      enumerable: !0,
	      configurable: !0,
	      writable: !0
	    }) : e[r] = t, e;
	  }
	  module.exports = _defineProperty, module.exports.__esModule = true, module.exports["default"] = module.exports;
	});
	var _defineProperty = /*@__PURE__*/getDefaultExportFromCjs(defineProperty);

	const useUpdate = handler => {
	  // Logic based on https://usehooks.com/useEventListener/
	  const savedHandler = react.useRef(handler);
	  react.useEffect(() => {
	    savedHandler.current = handler;
	  }, [handler]);
	  react.useEffect(() => {
	    const wrappedHandler = event => {
	      savedHandler.current(event.detail);
	    };
	    getRootElement().addEventListener('update', wrappedHandler);
	    return () => {
	      getRootElement().removeEventListener('update', wrappedHandler);
	    };
	  });
	};

	var reactJsxRuntime_production_min = createCommonjsModule(function (module, exports) {

	  var g = 60103;
	  exports.Fragment = 60107;
	  if ("function" === typeof Symbol && Symbol.for) {
	    var h = Symbol.for;
	    g = h("react.element");
	    exports.Fragment = h("react.fragment");
	  }
	  var m = react.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED.ReactCurrentOwner,
	    n = Object.prototype.hasOwnProperty,
	    p = {
	      key: !0,
	      ref: !0,
	      __self: !0,
	      __source: !0
	    };
	  function q(c, a, k) {
	    var b,
	      d = {},
	      e = null,
	      l = null;
	    void 0 !== k && (e = "" + k);
	    void 0 !== a.key && (e = "" + a.key);
	    void 0 !== a.ref && (l = a.ref);
	    for (b in a) n.call(a, b) && !p.hasOwnProperty(b) && (d[b] = a[b]);
	    if (c && c.defaultProps) for (b in a = c.defaultProps, a) void 0 === d[b] && (d[b] = a[b]);
	    return {
	      $$typeof: g,
	      type: c,
	      key: e,
	      ref: l,
	      props: d,
	      _owner: m.current
	    };
	  }
	  exports.jsx = q;
	  exports.jsxs = q;
	});

	createCommonjsModule(function (module, exports) {
	});

	var jsxRuntime = createCommonjsModule(function (module) {

	  {
	    module.exports = reactJsxRuntime_production_min;
	  }
	});

	function ownKeys$1(e, r) { var t = Object.keys(e); if (Object.getOwnPropertySymbols) { var o = Object.getOwnPropertySymbols(e); r && (o = o.filter(function (r) { return Object.getOwnPropertyDescriptor(e, r).enumerable; })), t.push.apply(t, o); } return t; }
	function _objectSpread$1(e) { for (var r = 1; r < arguments.length; r++) { var t = null != arguments[r] ? arguments[r] : {}; r % 2 ? ownKeys$1(Object(t), !0).forEach(function (r) { _defineProperty(e, r, t[r]); }) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(t)) : ownKeys$1(Object(t)).forEach(function (r) { Object.defineProperty(e, r, Object.getOwnPropertyDescriptor(t, r)); }); } return e; }
	const normalizeUnitName = unit => {
	  switch (unit) {
	    case 'bool':
	    case 'Bool':
	    case 'boolean':
	    case 'Boolean':
	      return 'bool';
	    case 'number':
	    case 'Number':
	      return 'number';
	    case 'Degrees':
	    case 'degree':
	      return 'degree';
	    case 'Percent':
	    case 'percent':
	      return 'percent';
	    case 'Feet':
	    case 'feet':
	    case 'feets':
	    case 'Feets':
	      return 'feet';
	    case 'Knots':
	    case 'knots':
	      return 'knots';
	    case 'Meters':
	      return 'Meter';
	    default:
	      return unit;
	  }
	};
	const errorCallback = () => {
	  throw Error('useSimVar was called in a React tree with no SimVarProvider');
	};
	const context = /*#__PURE__*/react.createContext({
	  retrieve: errorCallback,
	  update: errorCallback,
	  register: errorCallback,
	  unregister: errorCallback
	});
	const {
	  Provider: InternalProvider
	} = context;

	// once typings is next to tsconfig.json, use those units

	// this can also be replaced once /typings are available

	/**
	 * This component provides the basic functionality for the useSimVar hooks.
	 * By keeping the last known SimVar values inside this provider, we're
	 * effectively caching each SimVar, so that there is no additional overhead when
	 * using multiple useSimVar hooks for the same SimVar.
	 * For improved performance, this component will only trigger renders when the
	 * "update" custom event is emitted through an instrument.
	 */
	const SimVarProvider = _ref => {
	  let {
	    children
	  } = _ref;
	  const listeners = react.useRef({});
	  const [cache, setCache] = react.useState({});
	  useUpdate(deltaTime => {
	    const stateUpdates = {};
	    for (const [key, intervals] of Object.entries(listeners.current)) {
	      // First, let's check if there are any listeners at all
	      if (!intervals.length) {
	        continue;
	      }

	      // The refresh time is given by the *smallest* maximum update
	      // interval.
	      const threshold = Math.min(...intervals);
	      const lastUpdatedAgo = (cache[key] ? cache[key].lastUpdatedAgo || 0 : 0) + deltaTime;
	      if (lastUpdatedAgo >= threshold) {
	        // At this point, as we haven't updated this SimVar recently, we
	        // need to fetch the latest value from the simulator and store
	        // it.
	        const [name, rawUnit] = key.split('/');
	        const unit = normalizeUnitName(rawUnit);
	        stateUpdates[key] = {
	          value: name.startsWith('_GLOBAL_') ? SimVar.GetGlobalVarValue(name.substr(8), unit) : SimVar.GetSimVarValue(name, unit),
	          lastUpdatedAgo: lastUpdatedAgo % threshold
	        };
	      } else {
	        // Otherwise, just increment lastUpdatedAgo.
	        stateUpdates[key] = {
	          lastUpdatedAgo
	        };
	      }
	    }
	    setCache(oldCache => {
	      const newCache = {};
	      for (const [key, update] of Object.entries(stateUpdates)) {
	        newCache[key] = _objectSpread$1(_objectSpread$1({}, oldCache[key]), update);
	      }
	      return _objectSpread$1(_objectSpread$1({}, oldCache), newCache);
	    });
	  });
	  const getKey = (name, unit, global) => "".concat(global ? '_GLOBAL_' : '').concat(name, "/").concat(normalizeUnitName(unit));

	  /**
	   * This function will be called by the SimVar hooks through the context and
	   * retrieves the appropriate SimVar value from the cache if it exists, and
	   * retrieve it from the simulator otherwise.
	   * @param name The SimVar to update.
	   * @param unit The unit of the SimVar to update.
	   * @param force Whether to always bypass the cache and always retrieve it
	   * from the simulator.
	   */
	  const retrieve = (name, unit, force, global) => {
	    const key = getKey(name, unit, global || false);
	    if (cache[key] && !force) {
	      return cache[key].value;
	    }
	    const value = global ? SimVar.GetGlobalVarValue(name, unit) : SimVar.GetSimVarValue(name, unit);
	    setCache(oldCache => _objectSpread$1(_objectSpread$1({}, oldCache), {}, {
	      [key]: {
	        value,
	        lastUpdatedAgo: 0
	      }
	    }));
	    return value;
	  };

	  /**
	   * This function will be called by the SimVar hooks through the context and
	   * updates the appropriate SimVar for the specific unit with the supplied
	   * value.
	   * @param name The SimVar to update.
	   * @param unit The unit of the SimVar to update.
	   * @param value {*|(function(*): *)} Either the new value for the
	   * SimVar, or an update function that takes the old value and returns an
	   * updated value.
	   * @param proxy If the SimVar used to set the SimVar is different from the
	   * SimVar used to retrieve it, set this parameter to the SimVar for the set
	   * operation.
	   */
	  const update = (name, unit, value, proxy) => {
	    const key = getKey(name, unit, false);
	    setCache(oldCache => {
	      const newValue = typeof value === 'function' ? value(oldCache[key].value) : value;
	      SimVar.SetSimVarValue(proxy || name, unit, newValue);
	      return _objectSpread$1(_objectSpread$1({}, oldCache), {}, {
	        [key]: {
	          value: newValue,
	          lastUpdatedAgo: 0
	        }
	      });
	    });
	  };

	  /**
	   * This function will be called by the useSimVar hook through the context
	   * and ensures the SimVar with the supplied name and unit will be updated
	   * every maxStaleness.
	   */
	  const register = (name, unit, maxStaleness, global) => {
	    const key = getKey(name, unit, global);
	    if (!listeners.current[key]) {
	      listeners.current[key] = [];
	    }
	    listeners.current[key].push(maxStaleness || 0);
	  };

	  /**
	   * This function will be called by the useSimVar hook through the context
	   * and notifies us that there is one listener less for this specific SimVar
	   * and unit combination.
	   */
	  const unregister = (name, unit, maxStaleness, global) => {
	    const key = getKey(name, unit, global);
	    const old = listeners.current[key];
	    if (!Array.isArray(old) || old.length === 0) {
	      throw new Error('Attempted to unregisterHook with no known listener');
	    }
	    if (old.length === 1) {
	      // if we're unregistering the last entry, delete the array...
	      delete listeners.current[key];
	    } else {
	      // ...otherwise, filter out the first occurence of this value
	      const index = listeners.current[key].indexOf(maxStaleness || 0);
	      // splice removes in-place, so an assignment would be wrong here as the return value is the removed element
	      listeners.current[key].splice(index, 1);
	    }
	  };
	  return /*#__PURE__*/jsxRuntime.jsx(InternalProvider, {
	    value: {
	      retrieve,
	      update,
	      register,
	      unregister
	    },
	    children: children
	  });
	};

	/**
	 * The useSimVar hook provides an easy way to read and write SimVars from React.
	 *
	 * It's signature is similar to useState and it regularly refreshes the SimVar
	 * to ensure your React component stays in sync with the SimVar being modified
	 * from outside your component (like from other components, XML or SimConnect).
	 *
	 * You may optionally specify the maximum refresh interval. If the same SimVar
	 * is used in multiple places, this hook will automatically deduplicate those
	 * for maximum performance, rather than fetching the SimVar multiple times.
	 * Setting the SimVar will instantly cause it to be updated in all other places
	 * within the same React tree.
	 *
	 * @param name The name of the SimVar.
	 * @param unit The unit of the SimVar.
	 * @param maxStaleness The maximum time in milliseconds that may elapse before
	 * the next render will cause a SimVar refresh from the simulator. This
	 * parameter is only an upper bound! If another hook requests the same SimVar
	 * with a lower maxStaleness, this hook will also benefit from that and refresh
	 * the value more often.
	 *
	 * @example
	 * // the return value is the value itself and a setter, similar to useState
	 * const [v1, setV1] = useSimVar('L:AIRLINER_V1_SPEED', 'Knots');
	 *
	 * @example
	 * // only refresh the SimVar every 500ms (unless this SimVar is lower elsewhere)
	 * const [lightsTest] = useSimVar('L:XMLVAR_LTS_Test', 'Bool', 500);
	 *
	 * @returns {[*, (function(*): void)]}
	 *
	 * @see {@link useSplitSimVar} if your SimVar is set through a K event
	 * @see {@link useInteractionSimVar} if you emit an H event whenever your SimVar changes
	 * @see {@link useGlobalVar} if you have a Global Var instead
	 */
	const useSimVar = function (name, unit) {
	  let maxStaleness = arguments.length > 2 && arguments[2] !== undefined ? arguments[2] : 0;
	  const value = useSimVarValue(name, unit, maxStaleness);
	  const setter = useSimVarSetter(name, unit);
	  return [value, setter];
	};

	/**
	 * This is an internal hook that exposes the internal value for a SimVar only.
	 * You will usually want to useSimVar instead. Don't use this unless you know
	 * what you're doing and writing your own hook.
	 */
	const useSimVarValue = (name, unit, maxStaleness) => {
	  const contextValue = react.useContext(context);
	  react.useEffect(() => {
	    // This part of useEffect will be called whenever either:
	    // - the component has just mounted, or
	    // - one the parameters below (name, unit, maxStaleness) has changed.
	    // In these cases, we want to register our current parameters with the
	    // SimVarProvider that we access through the context.
	    contextValue.register(name, unit, maxStaleness, false);
	    return () => {
	      // This part of useEffect will be called whenever either:
	      // - one of the parameters below (name, unit, maxStaleness) is about
	      //   to change, or
	      // - the component is about to unmount
	      // In these cases, we want to unregister our current parameters from
	      // the SimVar provider, that we again access through the context.
	      contextValue.unregister(name, unit, maxStaleness, false);
	    };
	  }, [name, unit, maxStaleness]);
	  return contextValue.retrieve(name, unit);
	};

	/**
	 * This is an internal hook that exposes the internal setter for a SimVar only.
	 * You will usually want to useSimVar instead. Don't use this unless you know
	 * what you're doing and writing your own hook.
	 */
	const useSimVarSetter = (name, unit, proxy) => {
	  const contextValue = react.useContext(context);
	  return value => contextValue.update(name, unit, value, proxy);
	};

	const render = Slot => {
	  reactDom.render(/*#__PURE__*/jsxRuntime.jsx(SimVarProvider, {
	    children: Slot
	  }), getRenderTarget());
	};

	/**
	 * @remix-run/router v1.23.2
	 *
	 * Copyright (c) Remix Software Inc.
	 *
	 * This source code is licensed under the MIT license found in the
	 * LICENSE.md file in the root directory of this source tree.
	 *
	 * @license MIT
	 */
	function _extends$3() {
	  _extends$3 = Object.assign ? Object.assign.bind() : function (target) {
	    for (var i = 1; i < arguments.length; i++) {
	      var source = arguments[i];
	      for (var key in source) {
	        if (Object.prototype.hasOwnProperty.call(source, key)) {
	          target[key] = source[key];
	        }
	      }
	    }
	    return target;
	  };
	  return _extends$3.apply(this, arguments);
	}

	////////////////////////////////////////////////////////////////////////////////
	//#region Types and Constants
	////////////////////////////////////////////////////////////////////////////////
	/**
	 * Actions represent the type of change to a location value.
	 */
	var Action;
	(function (Action) {
	  /**
	   * A POP indicates a change to an arbitrary index in the history stack, such
	   * as a back or forward navigation. It does not describe the direction of the
	   * navigation, only that the current index changed.
	   *
	   * Note: This is the default action for newly created history objects.
	   */
	  Action["Pop"] = "POP";
	  /**
	   * A PUSH indicates a new entry being added to the history stack, such as when
	   * a link is clicked and a new page loads. When this happens, all subsequent
	   * entries in the stack are lost.
	   */
	  Action["Push"] = "PUSH";
	  /**
	   * A REPLACE indicates the entry at the current index in the history stack
	   * being replaced by a new one.
	   */
	  Action["Replace"] = "REPLACE";
	})(Action || (Action = {}));
	/**
	 * Memory history stores the current location in memory. It is designed for use
	 * in stateful non-browser environments like tests and React Native.
	 */
	function createMemoryHistory(options) {
	  if (options === void 0) {
	    options = {};
	  }
	  let {
	    initialEntries = ["/"],
	    initialIndex,
	    v5Compat = false
	  } = options;
	  let entries; // Declare so we can access from createMemoryLocation
	  entries = initialEntries.map((entry, index) => createMemoryLocation(entry, typeof entry === "string" ? null : entry.state, index === 0 ? "default" : undefined));
	  let index = clampIndex(initialIndex == null ? entries.length - 1 : initialIndex);
	  let action = Action.Pop;
	  let listener = null;
	  function clampIndex(n) {
	    return Math.min(Math.max(n, 0), entries.length - 1);
	  }
	  function getCurrentLocation() {
	    return entries[index];
	  }
	  function createMemoryLocation(to, state, key) {
	    if (state === void 0) {
	      state = null;
	    }
	    let location = createLocation(entries ? getCurrentLocation().pathname : "/", to, state, key);
	    warning(location.pathname.charAt(0) === "/", "relative pathnames are not supported in memory history: " + JSON.stringify(to));
	    return location;
	  }
	  function createHref(to) {
	    return typeof to === "string" ? to : createPath(to);
	  }
	  let history = {
	    get index() {
	      return index;
	    },
	    get action() {
	      return action;
	    },
	    get location() {
	      return getCurrentLocation();
	    },
	    createHref,
	    createURL(to) {
	      return new URL(createHref(to), "http://localhost");
	    },
	    encodeLocation(to) {
	      let path = typeof to === "string" ? parsePath(to) : to;
	      return {
	        pathname: path.pathname || "",
	        search: path.search || "",
	        hash: path.hash || ""
	      };
	    },
	    push(to, state) {
	      action = Action.Push;
	      let nextLocation = createMemoryLocation(to, state);
	      index += 1;
	      entries.splice(index, entries.length, nextLocation);
	      if (v5Compat && listener) {
	        listener({
	          action,
	          location: nextLocation,
	          delta: 1
	        });
	      }
	    },
	    replace(to, state) {
	      action = Action.Replace;
	      let nextLocation = createMemoryLocation(to, state);
	      entries[index] = nextLocation;
	      if (v5Compat && listener) {
	        listener({
	          action,
	          location: nextLocation,
	          delta: 0
	        });
	      }
	    },
	    go(delta) {
	      action = Action.Pop;
	      let nextIndex = clampIndex(index + delta);
	      let nextLocation = entries[nextIndex];
	      index = nextIndex;
	      if (listener) {
	        listener({
	          action,
	          location: nextLocation,
	          delta
	        });
	      }
	    },
	    listen(fn) {
	      listener = fn;
	      return () => {
	        listener = null;
	      };
	    }
	  };
	  return history;
	}
	function invariant(value, message) {
	  if (value === false || value === null || typeof value === "undefined") {
	    throw new Error(message);
	  }
	}
	function warning(cond, message) {
	  if (!cond) {
	    // eslint-disable-next-line no-console
	    if (typeof console !== "undefined") console.warn(message);
	    try {
	      // Welcome to debugging history!
	      //
	      // This error is thrown as a convenience, so you can more easily
	      // find the source for a warning that appears in the console by
	      // enabling "pause on exceptions" in your JavaScript debugger.
	      throw new Error(message);
	      // eslint-disable-next-line no-empty
	    } catch (e) {}
	  }
	}
	function createKey() {
	  return Math.random().toString(36).substr(2, 8);
	}
	/**
	 * Creates a Location object with a unique key from the given Path
	 */
	function createLocation(current, to, state, key) {
	  if (state === void 0) {
	    state = null;
	  }
	  let location = _extends$3({
	    pathname: typeof current === "string" ? current : current.pathname,
	    search: "",
	    hash: ""
	  }, typeof to === "string" ? parsePath(to) : to, {
	    state,
	    // TODO: This could be cleaned up.  push/replace should probably just take
	    // full Locations now and avoid the need to run through this flow at all
	    // But that's a pretty big refactor to the current test suite so going to
	    // keep as is for the time being and just let any incoming keys take precedence
	    key: to && to.key || key || createKey()
	  });
	  return location;
	}
	/**
	 * Creates a string URL path from the given pathname, search, and hash components.
	 */
	function createPath(_ref) {
	  let {
	    pathname = "/",
	    search = "",
	    hash = ""
	  } = _ref;
	  if (search && search !== "?") pathname += search.charAt(0) === "?" ? search : "?" + search;
	  if (hash && hash !== "#") pathname += hash.charAt(0) === "#" ? hash : "#" + hash;
	  return pathname;
	}
	/**
	 * Parses a string URL path into its separate pathname, search, and hash components.
	 */
	function parsePath(path) {
	  let parsedPath = {};
	  if (path) {
	    let hashIndex = path.indexOf("#");
	    if (hashIndex >= 0) {
	      parsedPath.hash = path.substr(hashIndex);
	      path = path.substr(0, hashIndex);
	    }
	    let searchIndex = path.indexOf("?");
	    if (searchIndex >= 0) {
	      parsedPath.search = path.substr(searchIndex);
	      path = path.substr(0, searchIndex);
	    }
	    if (path) {
	      parsedPath.pathname = path;
	    }
	  }
	  return parsedPath;
	}
	//#endregion

	var ResultType;
	(function (ResultType) {
	  ResultType["data"] = "data";
	  ResultType["deferred"] = "deferred";
	  ResultType["redirect"] = "redirect";
	  ResultType["error"] = "error";
	})(ResultType || (ResultType = {}));
	/**
	 * Matches the given routes to a location and returns the match data.
	 *
	 * @see https://reactrouter.com/v6/utils/match-routes
	 */
	function matchRoutes(routes, locationArg, basename) {
	  if (basename === void 0) {
	    basename = "/";
	  }
	  return matchRoutesImpl(routes, locationArg, basename, false);
	}
	function matchRoutesImpl(routes, locationArg, basename, allowPartial) {
	  let location = typeof locationArg === "string" ? parsePath(locationArg) : locationArg;
	  let pathname = stripBasename(location.pathname || "/", basename);
	  if (pathname == null) {
	    return null;
	  }
	  let branches = flattenRoutes(routes);
	  rankRouteBranches(branches);
	  let matches = null;
	  for (let i = 0; matches == null && i < branches.length; ++i) {
	    // Incoming pathnames are generally encoded from either window.location
	    // or from router.navigate, but we want to match against the unencoded
	    // paths in the route definitions.  Memory router locations won't be
	    // encoded here but there also shouldn't be anything to decode so this
	    // should be a safe operation.  This avoids needing matchRoutes to be
	    // history-aware.
	    let decoded = decodePath(pathname);
	    matches = matchRouteBranch(branches[i], decoded, allowPartial);
	  }
	  return matches;
	}
	function flattenRoutes(routes, branches, parentsMeta, parentPath) {
	  if (branches === void 0) {
	    branches = [];
	  }
	  if (parentsMeta === void 0) {
	    parentsMeta = [];
	  }
	  if (parentPath === void 0) {
	    parentPath = "";
	  }
	  let flattenRoute = (route, index, relativePath) => {
	    let meta = {
	      relativePath: relativePath === undefined ? route.path || "" : relativePath,
	      caseSensitive: route.caseSensitive === true,
	      childrenIndex: index,
	      route
	    };
	    if (meta.relativePath.startsWith("/")) {
	      invariant(meta.relativePath.startsWith(parentPath), "Absolute route path \"" + meta.relativePath + "\" nested under path " + ("\"" + parentPath + "\" is not valid. An absolute child route path ") + "must start with the combined path of all its parent routes.");
	      meta.relativePath = meta.relativePath.slice(parentPath.length);
	    }
	    let path = joinPaths([parentPath, meta.relativePath]);
	    let routesMeta = parentsMeta.concat(meta);
	    // Add the children before adding this route to the array, so we traverse the
	    // route tree depth-first and child routes appear before their parents in
	    // the "flattened" version.
	    if (route.children && route.children.length > 0) {
	      invariant(
	      // Our types know better, but runtime JS may not!
	      // @ts-expect-error
	      route.index !== true, "Index routes must not have child routes. Please remove " + ("all child routes from route path \"" + path + "\"."));
	      flattenRoutes(route.children, branches, routesMeta, path);
	    }
	    // Routes without a path shouldn't ever match by themselves unless they are
	    // index routes, so don't add them to the list of possible branches.
	    if (route.path == null && !route.index) {
	      return;
	    }
	    branches.push({
	      path,
	      score: computeScore(path, route.index),
	      routesMeta
	    });
	  };
	  routes.forEach((route, index) => {
	    var _route$path;
	    // coarse-grain check for optional params
	    if (route.path === "" || !((_route$path = route.path) != null && _route$path.includes("?"))) {
	      flattenRoute(route, index);
	    } else {
	      for (let exploded of explodeOptionalSegments(route.path)) {
	        flattenRoute(route, index, exploded);
	      }
	    }
	  });
	  return branches;
	}
	/**
	 * Computes all combinations of optional path segments for a given path,
	 * excluding combinations that are ambiguous and of lower priority.
	 *
	 * For example, `/one/:two?/three/:four?/:five?` explodes to:
	 * - `/one/three`
	 * - `/one/:two/three`
	 * - `/one/three/:four`
	 * - `/one/three/:five`
	 * - `/one/:two/three/:four`
	 * - `/one/:two/three/:five`
	 * - `/one/three/:four/:five`
	 * - `/one/:two/three/:four/:five`
	 */
	function explodeOptionalSegments(path) {
	  let segments = path.split("/");
	  if (segments.length === 0) return [];
	  let [first, ...rest] = segments;
	  // Optional path segments are denoted by a trailing `?`
	  let isOptional = first.endsWith("?");
	  // Compute the corresponding required segment: `foo?` -> `foo`
	  let required = first.replace(/\?$/, "");
	  if (rest.length === 0) {
	    // Intepret empty string as omitting an optional segment
	    // `["one", "", "three"]` corresponds to omitting `:two` from `/one/:two?/three` -> `/one/three`
	    return isOptional ? [required, ""] : [required];
	  }
	  let restExploded = explodeOptionalSegments(rest.join("/"));
	  let result = [];
	  // All child paths with the prefix.  Do this for all children before the
	  // optional version for all children, so we get consistent ordering where the
	  // parent optional aspect is preferred as required.  Otherwise, we can get
	  // child sections interspersed where deeper optional segments are higher than
	  // parent optional segments, where for example, /:two would explode _earlier_
	  // then /:one.  By always including the parent as required _for all children_
	  // first, we avoid this issue
	  result.push(...restExploded.map(subpath => subpath === "" ? required : [required, subpath].join("/")));
	  // Then, if this is an optional value, add all child versions without
	  if (isOptional) {
	    result.push(...restExploded);
	  }
	  // for absolute paths, ensure `/` instead of empty segment
	  return result.map(exploded => path.startsWith("/") && exploded === "" ? "/" : exploded);
	}
	function rankRouteBranches(branches) {
	  branches.sort((a, b) => a.score !== b.score ? b.score - a.score // Higher score first
	  : compareIndexes(a.routesMeta.map(meta => meta.childrenIndex), b.routesMeta.map(meta => meta.childrenIndex)));
	}
	const paramRe = /^:[\w-]+$/;
	const dynamicSegmentValue = 3;
	const indexRouteValue = 2;
	const emptySegmentValue = 1;
	const staticSegmentValue = 10;
	const splatPenalty = -2;
	const isSplat = s => s === "*";
	function computeScore(path, index) {
	  let segments = path.split("/");
	  let initialScore = segments.length;
	  if (segments.some(isSplat)) {
	    initialScore += splatPenalty;
	  }
	  if (index) {
	    initialScore += indexRouteValue;
	  }
	  return segments.filter(s => !isSplat(s)).reduce((score, segment) => score + (paramRe.test(segment) ? dynamicSegmentValue : segment === "" ? emptySegmentValue : staticSegmentValue), initialScore);
	}
	function compareIndexes(a, b) {
	  let siblings = a.length === b.length && a.slice(0, -1).every((n, i) => n === b[i]);
	  return siblings ?
	  // If two routes are siblings, we should try to match the earlier sibling
	  // first. This allows people to have fine-grained control over the matching
	  // behavior by simply putting routes with identical paths in the order they
	  // want them tried.
	  a[a.length - 1] - b[b.length - 1] :
	  // Otherwise, it doesn't really make sense to rank non-siblings by index,
	  // so they sort equally.
	  0;
	}
	function matchRouteBranch(branch, pathname, allowPartial) {
	  if (allowPartial === void 0) {
	    allowPartial = false;
	  }
	  let {
	    routesMeta
	  } = branch;
	  let matchedParams = {};
	  let matchedPathname = "/";
	  let matches = [];
	  for (let i = 0; i < routesMeta.length; ++i) {
	    let meta = routesMeta[i];
	    let end = i === routesMeta.length - 1;
	    let remainingPathname = matchedPathname === "/" ? pathname : pathname.slice(matchedPathname.length) || "/";
	    let match = matchPath({
	      path: meta.relativePath,
	      caseSensitive: meta.caseSensitive,
	      end
	    }, remainingPathname);
	    let route = meta.route;
	    if (!match && end && allowPartial && !routesMeta[routesMeta.length - 1].route.index) {
	      match = matchPath({
	        path: meta.relativePath,
	        caseSensitive: meta.caseSensitive,
	        end: false
	      }, remainingPathname);
	    }
	    if (!match) {
	      return null;
	    }
	    Object.assign(matchedParams, match.params);
	    matches.push({
	      // TODO: Can this as be avoided?
	      params: matchedParams,
	      pathname: joinPaths([matchedPathname, match.pathname]),
	      pathnameBase: normalizePathname(joinPaths([matchedPathname, match.pathnameBase])),
	      route
	    });
	    if (match.pathnameBase !== "/") {
	      matchedPathname = joinPaths([matchedPathname, match.pathnameBase]);
	    }
	  }
	  return matches;
	}
	/**
	 * Performs pattern matching on a URL pathname and returns information about
	 * the match.
	 *
	 * @see https://reactrouter.com/v6/utils/match-path
	 */
	function matchPath(pattern, pathname) {
	  if (typeof pattern === "string") {
	    pattern = {
	      path: pattern,
	      caseSensitive: false,
	      end: true
	    };
	  }
	  let [matcher, compiledParams] = compilePath(pattern.path, pattern.caseSensitive, pattern.end);
	  let match = pathname.match(matcher);
	  if (!match) return null;
	  let matchedPathname = match[0];
	  let pathnameBase = matchedPathname.replace(/(.)\/+$/, "$1");
	  let captureGroups = match.slice(1);
	  let params = compiledParams.reduce((memo, _ref, index) => {
	    let {
	      paramName,
	      isOptional
	    } = _ref;
	    // We need to compute the pathnameBase here using the raw splat value
	    // instead of using params["*"] later because it will be decoded then
	    if (paramName === "*") {
	      let splatValue = captureGroups[index] || "";
	      pathnameBase = matchedPathname.slice(0, matchedPathname.length - splatValue.length).replace(/(.)\/+$/, "$1");
	    }
	    const value = captureGroups[index];
	    if (isOptional && !value) {
	      memo[paramName] = undefined;
	    } else {
	      memo[paramName] = (value || "").replace(/%2F/g, "/");
	    }
	    return memo;
	  }, {});
	  return {
	    params,
	    pathname: matchedPathname,
	    pathnameBase,
	    pattern
	  };
	}
	function compilePath(path, caseSensitive, end) {
	  if (caseSensitive === void 0) {
	    caseSensitive = false;
	  }
	  if (end === void 0) {
	    end = true;
	  }
	  warning(path === "*" || !path.endsWith("*") || path.endsWith("/*"), "Route path \"" + path + "\" will be treated as if it were " + ("\"" + path.replace(/\*$/, "/*") + "\" because the `*` character must ") + "always follow a `/` in the pattern. To get rid of this warning, " + ("please change the route path to \"" + path.replace(/\*$/, "/*") + "\"."));
	  let params = [];
	  let regexpSource = "^" + path.replace(/\/*\*?$/, "") // Ignore trailing / and /*, we'll handle it below
	  .replace(/^\/*/, "/") // Make sure it has a leading /
	  .replace(/[\\.*+^${}|()[\]]/g, "\\$&") // Escape special regex chars
	  .replace(/\/:([\w-]+)(\?)?/g, (_, paramName, isOptional) => {
	    params.push({
	      paramName,
	      isOptional: isOptional != null
	    });
	    return isOptional ? "/?([^\\/]+)?" : "/([^\\/]+)";
	  });
	  if (path.endsWith("*")) {
	    params.push({
	      paramName: "*"
	    });
	    regexpSource += path === "*" || path === "/*" ? "(.*)$" // Already matched the initial /, just match the rest
	    : "(?:\\/(.+)|\\/*)$"; // Don't include the / in params["*"]
	  } else if (end) {
	    // When matching to the end, ignore trailing slashes
	    regexpSource += "\\/*$";
	  } else if (path !== "" && path !== "/") {
	    // If our path is non-empty and contains anything beyond an initial slash,
	    // then we have _some_ form of path in our regex, so we should expect to
	    // match only if we find the end of this path segment.  Look for an optional
	    // non-captured trailing slash (to match a portion of the URL) or the end
	    // of the path (if we've matched to the end).  We used to do this with a
	    // word boundary but that gives false positives on routes like
	    // /user-preferences since `-` counts as a word boundary.
	    regexpSource += "(?:(?=\\/|$))";
	  } else ;
	  let matcher = new RegExp(regexpSource, caseSensitive ? undefined : "i");
	  return [matcher, params];
	}
	function decodePath(value) {
	  try {
	    return value.split("/").map(v => decodeURIComponent(v).replace(/\//g, "%2F")).join("/");
	  } catch (error) {
	    warning(false, "The URL path \"" + value + "\" could not be decoded because it is is a " + "malformed URL segment. This is probably due to a bad percent " + ("encoding (" + error + ")."));
	    return value;
	  }
	}
	/**
	 * @private
	 */
	function stripBasename(pathname, basename) {
	  if (basename === "/") return pathname;
	  if (!pathname.toLowerCase().startsWith(basename.toLowerCase())) {
	    return null;
	  }
	  // We want to leave trailing slash behavior in the user's control, so if they
	  // specify a basename with a trailing slash, we should support it
	  let startIndex = basename.endsWith("/") ? basename.length - 1 : basename.length;
	  let nextChar = pathname.charAt(startIndex);
	  if (nextChar && nextChar !== "/") {
	    // pathname does not start with basename/
	    return null;
	  }
	  return pathname.slice(startIndex) || "/";
	}
	const ABSOLUTE_URL_REGEX$1 = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i;
	const isAbsoluteUrl = url => ABSOLUTE_URL_REGEX$1.test(url);
	/**
	 * Returns a resolved path object relative to the given pathname.
	 *
	 * @see https://reactrouter.com/v6/utils/resolve-path
	 */
	function resolvePath(to, fromPathname) {
	  if (fromPathname === void 0) {
	    fromPathname = "/";
	  }
	  let {
	    pathname: toPathname,
	    search = "",
	    hash = ""
	  } = typeof to === "string" ? parsePath(to) : to;
	  let pathname;
	  if (toPathname) {
	    if (isAbsoluteUrl(toPathname)) {
	      pathname = toPathname;
	    } else {
	      if (toPathname.includes("//")) {
	        let oldPathname = toPathname;
	        toPathname = toPathname.replace(/\/\/+/g, "/");
	        warning(false, "Pathnames cannot have embedded double slashes - normalizing " + (oldPathname + " -> " + toPathname));
	      }
	      if (toPathname.startsWith("/")) {
	        pathname = resolvePathname(toPathname.substring(1), "/");
	      } else {
	        pathname = resolvePathname(toPathname, fromPathname);
	      }
	    }
	  } else {
	    pathname = fromPathname;
	  }
	  return {
	    pathname,
	    search: normalizeSearch(search),
	    hash: normalizeHash(hash)
	  };
	}
	function resolvePathname(relativePath, fromPathname) {
	  let segments = fromPathname.replace(/\/+$/, "").split("/");
	  let relativeSegments = relativePath.split("/");
	  relativeSegments.forEach(segment => {
	    if (segment === "..") {
	      // Keep the root "" segment so the pathname starts at /
	      if (segments.length > 1) segments.pop();
	    } else if (segment !== ".") {
	      segments.push(segment);
	    }
	  });
	  return segments.length > 1 ? segments.join("/") : "/";
	}
	function getInvalidPathError(char, field, dest, path) {
	  return "Cannot include a '" + char + "' character in a manually specified " + ("`to." + field + "` field [" + JSON.stringify(path) + "].  Please separate it out to the ") + ("`to." + dest + "` field. Alternatively you may provide the full path as ") + "a string in <Link to=\"...\"> and the router will parse it for you.";
	}
	/**
	 * @private
	 *
	 * When processing relative navigation we want to ignore ancestor routes that
	 * do not contribute to the path, such that index/pathless layout routes don't
	 * interfere.
	 *
	 * For example, when moving a route element into an index route and/or a
	 * pathless layout route, relative link behavior contained within should stay
	 * the same.  Both of the following examples should link back to the root:
	 *
	 *   <Route path="/">
	 *     <Route path="accounts" element={<Link to=".."}>
	 *   </Route>
	 *
	 *   <Route path="/">
	 *     <Route path="accounts">
	 *       <Route element={<AccountsLayout />}>       // <-- Does not contribute
	 *         <Route index element={<Link to=".."} />  // <-- Does not contribute
	 *       </Route
	 *     </Route>
	 *   </Route>
	 */
	function getPathContributingMatches(matches) {
	  return matches.filter((match, index) => index === 0 || match.route.path && match.route.path.length > 0);
	}
	// Return the array of pathnames for the current route matches - used to
	// generate the routePathnames input for resolveTo()
	function getResolveToMatches(matches, v7_relativeSplatPath) {
	  let pathMatches = getPathContributingMatches(matches);
	  // When v7_relativeSplatPath is enabled, use the full pathname for the leaf
	  // match so we include splat values for "." links.  See:
	  // https://github.com/remix-run/react-router/issues/11052#issuecomment-1836589329
	  if (v7_relativeSplatPath) {
	    return pathMatches.map((match, idx) => idx === pathMatches.length - 1 ? match.pathname : match.pathnameBase);
	  }
	  return pathMatches.map(match => match.pathnameBase);
	}
	/**
	 * @private
	 */
	function resolveTo(toArg, routePathnames, locationPathname, isPathRelative) {
	  if (isPathRelative === void 0) {
	    isPathRelative = false;
	  }
	  let to;
	  if (typeof toArg === "string") {
	    to = parsePath(toArg);
	  } else {
	    to = _extends$3({}, toArg);
	    invariant(!to.pathname || !to.pathname.includes("?"), getInvalidPathError("?", "pathname", "search", to));
	    invariant(!to.pathname || !to.pathname.includes("#"), getInvalidPathError("#", "pathname", "hash", to));
	    invariant(!to.search || !to.search.includes("#"), getInvalidPathError("#", "search", "hash", to));
	  }
	  let isEmptyPath = toArg === "" || to.pathname === "";
	  let toPathname = isEmptyPath ? "/" : to.pathname;
	  let from;
	  // Routing is relative to the current pathname if explicitly requested.
	  //
	  // If a pathname is explicitly provided in `to`, it should be relative to the
	  // route context. This is explained in `Note on `<Link to>` values` in our
	  // migration guide from v5 as a means of disambiguation between `to` values
	  // that begin with `/` and those that do not. However, this is problematic for
	  // `to` values that do not provide a pathname. `to` can simply be a search or
	  // hash string, in which case we should assume that the navigation is relative
	  // to the current location's pathname and *not* the route pathname.
	  if (toPathname == null) {
	    from = locationPathname;
	  } else {
	    let routePathnameIndex = routePathnames.length - 1;
	    // With relative="route" (the default), each leading .. segment means
	    // "go up one route" instead of "go up one URL segment".  This is a key
	    // difference from how <a href> works and a major reason we call this a
	    // "to" value instead of a "href".
	    if (!isPathRelative && toPathname.startsWith("..")) {
	      let toSegments = toPathname.split("/");
	      while (toSegments[0] === "..") {
	        toSegments.shift();
	        routePathnameIndex -= 1;
	      }
	      to.pathname = toSegments.join("/");
	    }
	    from = routePathnameIndex >= 0 ? routePathnames[routePathnameIndex] : "/";
	  }
	  let path = resolvePath(to, from);
	  // Ensure the pathname has a trailing slash if the original "to" had one
	  let hasExplicitTrailingSlash = toPathname && toPathname !== "/" && toPathname.endsWith("/");
	  // Or if this was a link to the current path which has a trailing slash
	  let hasCurrentTrailingSlash = (isEmptyPath || toPathname === ".") && locationPathname.endsWith("/");
	  if (!path.pathname.endsWith("/") && (hasExplicitTrailingSlash || hasCurrentTrailingSlash)) {
	    path.pathname += "/";
	  }
	  return path;
	}
	/**
	 * @private
	 */
	const joinPaths = paths => paths.join("/").replace(/\/\/+/g, "/");
	/**
	 * @private
	 */
	const normalizePathname = pathname => pathname.replace(/\/+$/, "").replace(/^\/*/, "/");
	/**
	 * @private
	 */
	const normalizeSearch = search => !search || search === "?" ? "" : search.startsWith("?") ? search : "?" + search;
	/**
	 * @private
	 */
	const normalizeHash = hash => !hash || hash === "#" ? "" : hash.startsWith("#") ? hash : "#" + hash;
	/**
	 * Check if the given error is an ErrorResponse generated from a 4xx/5xx
	 * Response thrown from an action/loader
	 */
	function isRouteErrorResponse(error) {
	  return error != null && typeof error.status === "number" && typeof error.statusText === "string" && typeof error.internal === "boolean" && "data" in error;
	}
	const validMutationMethodsArr = ["post", "put", "patch", "delete"];
	["get", ...validMutationMethodsArr];

	/**
	 * React Router v6.30.3
	 *
	 * Copyright (c) Remix Software Inc.
	 *
	 * This source code is licensed under the MIT license found in the
	 * LICENSE.md file in the root directory of this source tree.
	 *
	 * @license MIT
	 */
	function _extends$2() {
	  _extends$2 = Object.assign ? Object.assign.bind() : function (target) {
	    for (var i = 1; i < arguments.length; i++) {
	      var source = arguments[i];
	      for (var key in source) {
	        if (Object.prototype.hasOwnProperty.call(source, key)) {
	          target[key] = source[key];
	        }
	      }
	    }
	    return target;
	  };
	  return _extends$2.apply(this, arguments);
	}

	// Create react-specific types from the agnostic types in @remix-run/router to
	// export from react-router
	const DataRouterContext = /*#__PURE__*/react.createContext(null);
	const DataRouterStateContext = /*#__PURE__*/react.createContext(null);

	/**
	 * A Navigator is a "location changer"; it's how you get to different locations.
	 *
	 * Every history instance conforms to the Navigator interface, but the
	 * distinction is useful primarily when it comes to the low-level `<Router>` API
	 * where both the location and a navigator must be provided separately in order
	 * to avoid "tearing" that may occur in a suspense-enabled app if the action
	 * and/or location were to be read directly from the history instance.
	 */

	const NavigationContext = /*#__PURE__*/react.createContext(null);
	const LocationContext = /*#__PURE__*/react.createContext(null);
	const RouteContext = /*#__PURE__*/react.createContext({
	  outlet: null,
	  matches: [],
	  isDataRoute: false
	});
	const RouteErrorContext = /*#__PURE__*/react.createContext(null);

	/**
	 * Returns the full href for the given "to" value. This is useful for building
	 * custom links that are also accessible and preserve right-click behavior.
	 *
	 * @see https://reactrouter.com/v6/hooks/use-href
	 */
	function useHref(to, _temp) {
	  let {
	    relative
	  } = _temp === void 0 ? {} : _temp;
	  !useInRouterContext() ? invariant(false) : void 0;
	  let {
	    basename,
	    navigator
	  } = react.useContext(NavigationContext);
	  let {
	    hash,
	    pathname,
	    search
	  } = useResolvedPath(to, {
	    relative
	  });
	  let joinedPathname = pathname;

	  // If we're operating within a basename, prepend it to the pathname prior
	  // to creating the href.  If this is a root navigation, then just use the raw
	  // basename which allows the basename to have full control over the presence
	  // of a trailing slash on root links
	  if (basename !== "/") {
	    joinedPathname = pathname === "/" ? basename : joinPaths([basename, pathname]);
	  }
	  return navigator.createHref({
	    pathname: joinedPathname,
	    search,
	    hash
	  });
	}

	/**
	 * Returns true if this component is a descendant of a `<Router>`.
	 *
	 * @see https://reactrouter.com/v6/hooks/use-in-router-context
	 */
	function useInRouterContext() {
	  return react.useContext(LocationContext) != null;
	}

	/**
	 * Returns the current location object, which represents the current URL in web
	 * browsers.
	 *
	 * Note: If you're using this it may mean you're doing some of your own
	 * "routing" in your app, and we'd like to know what your use case is. We may
	 * be able to provide something higher-level to better suit your needs.
	 *
	 * @see https://reactrouter.com/v6/hooks/use-location
	 */
	function useLocation() {
	  !useInRouterContext() ? invariant(false) : void 0;
	  return react.useContext(LocationContext).location;
	}

	// Mute warnings for calls to useNavigate in SSR environments
	function useIsomorphicLayoutEffect(cb) {
	  let isStatic = react.useContext(NavigationContext).static;
	  if (!isStatic) {
	    // We should be able to get rid of this once react 18.3 is released
	    // See: https://github.com/facebook/react/pull/26395
	    // eslint-disable-next-line react-hooks/rules-of-hooks
	    react.useLayoutEffect(cb);
	  }
	}

	/**
	 * Returns an imperative method for changing the location. Used by `<Link>`s, but
	 * may also be used by other elements to change the location.
	 *
	 * @see https://reactrouter.com/v6/hooks/use-navigate
	 */
	function useNavigate() {
	  let {
	    isDataRoute
	  } = react.useContext(RouteContext);
	  // Conditional usage is OK here because the usage of a data router is static
	  // eslint-disable-next-line react-hooks/rules-of-hooks
	  return isDataRoute ? useNavigateStable() : useNavigateUnstable();
	}
	function useNavigateUnstable() {
	  !useInRouterContext() ? invariant(false) : void 0;
	  let dataRouterContext = react.useContext(DataRouterContext);
	  let {
	    basename,
	    future,
	    navigator
	  } = react.useContext(NavigationContext);
	  let {
	    matches
	  } = react.useContext(RouteContext);
	  let {
	    pathname: locationPathname
	  } = useLocation();
	  let routePathnamesJson = JSON.stringify(getResolveToMatches(matches, future.v7_relativeSplatPath));
	  let activeRef = react.useRef(false);
	  useIsomorphicLayoutEffect(() => {
	    activeRef.current = true;
	  });
	  let navigate = react.useCallback(function (to, options) {
	    if (options === void 0) {
	      options = {};
	    }

	    // Short circuit here since if this happens on first render the navigate
	    // is useless because we haven't wired up our history listener yet
	    if (!activeRef.current) return;
	    if (typeof to === "number") {
	      navigator.go(to);
	      return;
	    }
	    let path = resolveTo(to, JSON.parse(routePathnamesJson), locationPathname, options.relative === "path");

	    // If we're operating within a basename, prepend it to the pathname prior
	    // to handing off to history (but only if we're not in a data router,
	    // otherwise it'll prepend the basename inside of the router).
	    // If this is a root navigation, then we navigate to the raw basename
	    // which allows the basename to have full control over the presence of a
	    // trailing slash on root links
	    if (dataRouterContext == null && basename !== "/") {
	      path.pathname = path.pathname === "/" ? basename : joinPaths([basename, path.pathname]);
	    }
	    (!!options.replace ? navigator.replace : navigator.push)(path, options.state, options);
	  }, [basename, navigator, routePathnamesJson, locationPathname, dataRouterContext]);
	  return navigate;
	}

	/**
	 * Resolves the pathname of the given `to` value against the current location.
	 *
	 * @see https://reactrouter.com/v6/hooks/use-resolved-path
	 */
	function useResolvedPath(to, _temp2) {
	  let {
	    relative
	  } = _temp2 === void 0 ? {} : _temp2;
	  let {
	    future
	  } = react.useContext(NavigationContext);
	  let {
	    matches
	  } = react.useContext(RouteContext);
	  let {
	    pathname: locationPathname
	  } = useLocation();
	  let routePathnamesJson = JSON.stringify(getResolveToMatches(matches, future.v7_relativeSplatPath));
	  return react.useMemo(() => resolveTo(to, JSON.parse(routePathnamesJson), locationPathname, relative === "path"), [to, routePathnamesJson, locationPathname, relative]);
	}

	/**
	 * Returns the element of the route that matched the current location, prepared
	 * with the correct context to render the remainder of the route tree. Route
	 * elements in the tree must render an `<Outlet>` to render their child route's
	 * element.
	 *
	 * @see https://reactrouter.com/v6/hooks/use-routes
	 */
	function useRoutes(routes, locationArg) {
	  return useRoutesImpl(routes, locationArg);
	}

	// Internal implementation with accept optional param for RouterProvider usage
	function useRoutesImpl(routes, locationArg, dataRouterState, future) {
	  !useInRouterContext() ? invariant(false) : void 0;
	  let {
	    navigator
	  } = react.useContext(NavigationContext);
	  let {
	    matches: parentMatches
	  } = react.useContext(RouteContext);
	  let routeMatch = parentMatches[parentMatches.length - 1];
	  let parentParams = routeMatch ? routeMatch.params : {};
	  routeMatch ? routeMatch.pathname : "/";
	  let parentPathnameBase = routeMatch ? routeMatch.pathnameBase : "/";
	  routeMatch && routeMatch.route;
	  let locationFromContext = useLocation();
	  let location;
	  if (locationArg) {
	    var _parsedLocationArg$pa;
	    let parsedLocationArg = typeof locationArg === "string" ? parsePath(locationArg) : locationArg;
	    !(parentPathnameBase === "/" || ((_parsedLocationArg$pa = parsedLocationArg.pathname) == null ? void 0 : _parsedLocationArg$pa.startsWith(parentPathnameBase))) ? invariant(false) : void 0;
	    location = parsedLocationArg;
	  } else {
	    location = locationFromContext;
	  }
	  let pathname = location.pathname || "/";
	  let remainingPathname = pathname;
	  if (parentPathnameBase !== "/") {
	    // Determine the remaining pathname by removing the # of URL segments the
	    // parentPathnameBase has, instead of removing based on character count.
	    // This is because we can't guarantee that incoming/outgoing encodings/
	    // decodings will match exactly.
	    // We decode paths before matching on a per-segment basis with
	    // decodeURIComponent(), but we re-encode pathnames via `new URL()` so they
	    // match what `window.location.pathname` would reflect.  Those don't 100%
	    // align when it comes to encoded URI characters such as % and &.
	    //
	    // So we may end up with:
	    //   pathname:           "/descendant/a%25b/match"
	    //   parentPathnameBase: "/descendant/a%b"
	    //
	    // And the direct substring removal approach won't work :/
	    let parentSegments = parentPathnameBase.replace(/^\//, "").split("/");
	    let segments = pathname.replace(/^\//, "").split("/");
	    remainingPathname = "/" + segments.slice(parentSegments.length).join("/");
	  }
	  let matches = matchRoutes(routes, {
	    pathname: remainingPathname
	  });
	  let renderedMatches = _renderMatches(matches && matches.map(match => Object.assign({}, match, {
	    params: Object.assign({}, parentParams, match.params),
	    pathname: joinPaths([parentPathnameBase,
	    // Re-encode pathnames that were decoded inside matchRoutes
	    navigator.encodeLocation ? navigator.encodeLocation(match.pathname).pathname : match.pathname]),
	    pathnameBase: match.pathnameBase === "/" ? parentPathnameBase : joinPaths([parentPathnameBase,
	    // Re-encode pathnames that were decoded inside matchRoutes
	    navigator.encodeLocation ? navigator.encodeLocation(match.pathnameBase).pathname : match.pathnameBase])
	  })), parentMatches, dataRouterState, future);

	  // When a user passes in a `locationArg`, the associated routes need to
	  // be wrapped in a new `LocationContext.Provider` in order for `useLocation`
	  // to use the scoped location instead of the global location.
	  if (locationArg && renderedMatches) {
	    return /*#__PURE__*/react.createElement(LocationContext.Provider, {
	      value: {
	        location: _extends$2({
	          pathname: "/",
	          search: "",
	          hash: "",
	          state: null,
	          key: "default"
	        }, location),
	        navigationType: Action.Pop
	      }
	    }, renderedMatches);
	  }
	  return renderedMatches;
	}
	function DefaultErrorComponent() {
	  let error = useRouteError();
	  let message = isRouteErrorResponse(error) ? error.status + " " + error.statusText : error instanceof Error ? error.message : JSON.stringify(error);
	  let stack = error instanceof Error ? error.stack : null;
	  let lightgrey = "rgba(200,200,200, 0.5)";
	  let preStyles = {
	    padding: "0.5rem",
	    backgroundColor: lightgrey
	  };
	  let devInfo = null;
	  return /*#__PURE__*/react.createElement(react.Fragment, null, /*#__PURE__*/react.createElement("h2", null, "Unexpected Application Error!"), /*#__PURE__*/react.createElement("h3", {
	    style: {
	      fontStyle: "italic"
	    }
	  }, message), stack ? /*#__PURE__*/react.createElement("pre", {
	    style: preStyles
	  }, stack) : null, devInfo);
	}
	const defaultErrorElement = /*#__PURE__*/react.createElement(DefaultErrorComponent, null);
	class RenderErrorBoundary extends react.Component {
	  constructor(props) {
	    super(props);
	    this.state = {
	      location: props.location,
	      revalidation: props.revalidation,
	      error: props.error
	    };
	  }
	  static getDerivedStateFromError(error) {
	    return {
	      error: error
	    };
	  }
	  static getDerivedStateFromProps(props, state) {
	    // When we get into an error state, the user will likely click "back" to the
	    // previous page that didn't have an error. Because this wraps the entire
	    // application, that will have no effect--the error page continues to display.
	    // This gives us a mechanism to recover from the error when the location changes.
	    //
	    // Whether we're in an error state or not, we update the location in state
	    // so that when we are in an error state, it gets reset when a new location
	    // comes in and the user recovers from the error.
	    if (state.location !== props.location || state.revalidation !== "idle" && props.revalidation === "idle") {
	      return {
	        error: props.error,
	        location: props.location,
	        revalidation: props.revalidation
	      };
	    }

	    // If we're not changing locations, preserve the location but still surface
	    // any new errors that may come through. We retain the existing error, we do
	    // this because the error provided from the app state may be cleared without
	    // the location changing.
	    return {
	      error: props.error !== undefined ? props.error : state.error,
	      location: state.location,
	      revalidation: props.revalidation || state.revalidation
	    };
	  }
	  componentDidCatch(error, errorInfo) {
	    console.error("React Router caught the following error during render", error, errorInfo);
	  }
	  render() {
	    return this.state.error !== undefined ? /*#__PURE__*/react.createElement(RouteContext.Provider, {
	      value: this.props.routeContext
	    }, /*#__PURE__*/react.createElement(RouteErrorContext.Provider, {
	      value: this.state.error,
	      children: this.props.component
	    })) : this.props.children;
	  }
	}
	function RenderedRoute(_ref) {
	  let {
	    routeContext,
	    match,
	    children
	  } = _ref;
	  let dataRouterContext = react.useContext(DataRouterContext);

	  // Track how deep we got in our render pass to emulate SSR componentDidCatch
	  // in a DataStaticRouter
	  if (dataRouterContext && dataRouterContext.static && dataRouterContext.staticContext && (match.route.errorElement || match.route.ErrorBoundary)) {
	    dataRouterContext.staticContext._deepestRenderedBoundaryId = match.route.id;
	  }
	  return /*#__PURE__*/react.createElement(RouteContext.Provider, {
	    value: routeContext
	  }, children);
	}
	function _renderMatches(matches, parentMatches, dataRouterState, future) {
	  var _dataRouterState;
	  if (parentMatches === void 0) {
	    parentMatches = [];
	  }
	  if (dataRouterState === void 0) {
	    dataRouterState = null;
	  }
	  if (future === void 0) {
	    future = null;
	  }
	  if (matches == null) {
	    var _future;
	    if (!dataRouterState) {
	      return null;
	    }
	    if (dataRouterState.errors) {
	      // Don't bail if we have data router errors so we can render them in the
	      // boundary.  Use the pre-matched (or shimmed) matches
	      matches = dataRouterState.matches;
	    } else if ((_future = future) != null && _future.v7_partialHydration && parentMatches.length === 0 && !dataRouterState.initialized && dataRouterState.matches.length > 0) {
	      // Don't bail if we're initializing with partial hydration and we have
	      // router matches.  That means we're actively running `patchRoutesOnNavigation`
	      // so we should render down the partial matches to the appropriate
	      // `HydrateFallback`.  We only do this if `parentMatches` is empty so it
	      // only impacts the root matches for `RouterProvider` and no descendant
	      // `<Routes>`
	      matches = dataRouterState.matches;
	    } else {
	      return null;
	    }
	  }
	  let renderedMatches = matches;

	  // If we have data errors, trim matches to the highest error boundary
	  let errors = (_dataRouterState = dataRouterState) == null ? void 0 : _dataRouterState.errors;
	  if (errors != null) {
	    let errorIndex = renderedMatches.findIndex(m => m.route.id && (errors == null ? void 0 : errors[m.route.id]) !== undefined);
	    !(errorIndex >= 0) ? invariant(false) : void 0;
	    renderedMatches = renderedMatches.slice(0, Math.min(renderedMatches.length, errorIndex + 1));
	  }

	  // If we're in a partial hydration mode, detect if we need to render down to
	  // a given HydrateFallback while we load the rest of the hydration data
	  let renderFallback = false;
	  let fallbackIndex = -1;
	  if (dataRouterState && future && future.v7_partialHydration) {
	    for (let i = 0; i < renderedMatches.length; i++) {
	      let match = renderedMatches[i];
	      // Track the deepest fallback up until the first route without data
	      if (match.route.HydrateFallback || match.route.hydrateFallbackElement) {
	        fallbackIndex = i;
	      }
	      if (match.route.id) {
	        let {
	          loaderData,
	          errors
	        } = dataRouterState;
	        let needsToRunLoader = match.route.loader && loaderData[match.route.id] === undefined && (!errors || errors[match.route.id] === undefined);
	        if (match.route.lazy || needsToRunLoader) {
	          // We found the first route that's not ready to render (waiting on
	          // lazy, or has a loader that hasn't run yet).  Flag that we need to
	          // render a fallback and render up until the appropriate fallback
	          renderFallback = true;
	          if (fallbackIndex >= 0) {
	            renderedMatches = renderedMatches.slice(0, fallbackIndex + 1);
	          } else {
	            renderedMatches = [renderedMatches[0]];
	          }
	          break;
	        }
	      }
	    }
	  }
	  return renderedMatches.reduceRight((outlet, match, index) => {
	    // Only data routers handle errors/fallbacks
	    let error;
	    let shouldRenderHydrateFallback = false;
	    let errorElement = null;
	    let hydrateFallbackElement = null;
	    if (dataRouterState) {
	      error = errors && match.route.id ? errors[match.route.id] : undefined;
	      errorElement = match.route.errorElement || defaultErrorElement;
	      if (renderFallback) {
	        if (fallbackIndex < 0 && index === 0) {
	          warningOnce("route-fallback", false);
	          shouldRenderHydrateFallback = true;
	          hydrateFallbackElement = null;
	        } else if (fallbackIndex === index) {
	          shouldRenderHydrateFallback = true;
	          hydrateFallbackElement = match.route.hydrateFallbackElement || null;
	        }
	      }
	    }
	    let matches = parentMatches.concat(renderedMatches.slice(0, index + 1));
	    let getChildren = () => {
	      let children;
	      if (error) {
	        children = errorElement;
	      } else if (shouldRenderHydrateFallback) {
	        children = hydrateFallbackElement;
	      } else if (match.route.Component) {
	        // Note: This is a de-optimized path since React won't re-use the
	        // ReactElement since it's identity changes with each new
	        // React.createElement call.  We keep this so folks can use
	        // `<Route Component={...}>` in `<Routes>` but generally `Component`
	        // usage is only advised in `RouterProvider` when we can convert it to
	        // `element` ahead of time.
	        children = /*#__PURE__*/react.createElement(match.route.Component, null);
	      } else if (match.route.element) {
	        children = match.route.element;
	      } else {
	        children = outlet;
	      }
	      return /*#__PURE__*/react.createElement(RenderedRoute, {
	        match: match,
	        routeContext: {
	          outlet,
	          matches,
	          isDataRoute: dataRouterState != null
	        },
	        children: children
	      });
	    };
	    // Only wrap in an error boundary within data router usages when we have an
	    // ErrorBoundary/errorElement on this route.  Otherwise let it bubble up to
	    // an ancestor ErrorBoundary/errorElement
	    return dataRouterState && (match.route.ErrorBoundary || match.route.errorElement || index === 0) ? /*#__PURE__*/react.createElement(RenderErrorBoundary, {
	      location: dataRouterState.location,
	      revalidation: dataRouterState.revalidation,
	      component: errorElement,
	      error: error,
	      children: getChildren(),
	      routeContext: {
	        outlet: null,
	        matches,
	        isDataRoute: true
	      }
	    }) : getChildren();
	  }, null);
	}
	var DataRouterHook$1 = /*#__PURE__*/function (DataRouterHook) {
	  DataRouterHook["UseBlocker"] = "useBlocker";
	  DataRouterHook["UseRevalidator"] = "useRevalidator";
	  DataRouterHook["UseNavigateStable"] = "useNavigate";
	  return DataRouterHook;
	}(DataRouterHook$1 || {});
	var DataRouterStateHook$1 = /*#__PURE__*/function (DataRouterStateHook) {
	  DataRouterStateHook["UseBlocker"] = "useBlocker";
	  DataRouterStateHook["UseLoaderData"] = "useLoaderData";
	  DataRouterStateHook["UseActionData"] = "useActionData";
	  DataRouterStateHook["UseRouteError"] = "useRouteError";
	  DataRouterStateHook["UseNavigation"] = "useNavigation";
	  DataRouterStateHook["UseRouteLoaderData"] = "useRouteLoaderData";
	  DataRouterStateHook["UseMatches"] = "useMatches";
	  DataRouterStateHook["UseRevalidator"] = "useRevalidator";
	  DataRouterStateHook["UseNavigateStable"] = "useNavigate";
	  DataRouterStateHook["UseRouteId"] = "useRouteId";
	  return DataRouterStateHook;
	}(DataRouterStateHook$1 || {});
	function useDataRouterContext(hookName) {
	  let ctx = react.useContext(DataRouterContext);
	  !ctx ? invariant(false) : void 0;
	  return ctx;
	}
	function useDataRouterState(hookName) {
	  let state = react.useContext(DataRouterStateContext);
	  !state ? invariant(false) : void 0;
	  return state;
	}
	function useRouteContext(hookName) {
	  let route = react.useContext(RouteContext);
	  !route ? invariant(false) : void 0;
	  return route;
	}

	// Internal version with hookName-aware debugging
	function useCurrentRouteId(hookName) {
	  let route = useRouteContext();
	  let thisRoute = route.matches[route.matches.length - 1];
	  !thisRoute.route.id ? invariant(false) : void 0;
	  return thisRoute.route.id;
	}

	/**
	 * Returns the nearest ancestor Route error, which could be a loader/action
	 * error or a render error.  This is intended to be called from your
	 * ErrorBoundary/errorElement to display a proper error message.
	 */
	function useRouteError() {
	  var _state$errors;
	  let error = react.useContext(RouteErrorContext);
	  let state = useDataRouterState(DataRouterStateHook$1.UseRouteError);
	  let routeId = useCurrentRouteId(DataRouterStateHook$1.UseRouteError);

	  // If this was a render error, we put it in a RouteError context inside
	  // of RenderErrorBoundary
	  if (error !== undefined) {
	    return error;
	  }

	  // Otherwise look for errors from our data router state
	  return (_state$errors = state.errors) == null ? void 0 : _state$errors[routeId];
	}

	/**
	 * Stable version of useNavigate that is used when we are in the context of
	 * a RouterProvider.
	 */
	function useNavigateStable() {
	  let {
	    router
	  } = useDataRouterContext(DataRouterHook$1.UseNavigateStable);
	  let id = useCurrentRouteId(DataRouterStateHook$1.UseNavigateStable);
	  let activeRef = react.useRef(false);
	  useIsomorphicLayoutEffect(() => {
	    activeRef.current = true;
	  });
	  let navigate = react.useCallback(function (to, options) {
	    if (options === void 0) {
	      options = {};
	    }

	    // Short circuit here since if this happens on first render the navigate
	    // is useless because we haven't wired up our router subscriber yet
	    if (!activeRef.current) return;
	    if (typeof to === "number") {
	      router.navigate(to);
	    } else {
	      router.navigate(to, _extends$2({
	        fromRouteId: id
	      }, options));
	    }
	  }, [router, id]);
	  return navigate;
	}
	const alreadyWarned$1 = {};
	function warningOnce(key, cond, message) {
	  if (!cond && !alreadyWarned$1[key]) {
	    alreadyWarned$1[key] = true;
	  }
	}
	function logV6DeprecationWarnings(renderFuture, routerFuture) {
	  if ((renderFuture == null ? void 0 : renderFuture.v7_startTransition) === undefined) ;
	  if ((renderFuture == null ? void 0 : renderFuture.v7_relativeSplatPath) === undefined && (!routerFuture || routerFuture.v7_relativeSplatPath === undefined)) ;
	  if (routerFuture) {
	    if (routerFuture.v7_fetcherPersist === undefined) ;
	    if (routerFuture.v7_normalizeFormMethod === undefined) ;
	    if (routerFuture.v7_partialHydration === undefined) ;
	    if (routerFuture.v7_skipActionErrorRevalidation === undefined) ;
	  }
	}

	/**
	  Webpack + React 17 fails to compile on any of the following because webpack
	  complains that `startTransition` doesn't exist in `React`:
	  * import { startTransition } from "react"
	  * import * as React from from "react";
	    "startTransition" in React ? React.startTransition(() => setState()) : setState()
	  * import * as React from from "react";
	    "startTransition" in React ? React["startTransition"](() => setState()) : setState()

	  Moving it to a constant such as the following solves the Webpack/React 17 issue:
	  * import * as React from from "react";
	    const START_TRANSITION = "startTransition";
	    START_TRANSITION in React ? React[START_TRANSITION](() => setState()) : setState()

	  However, that introduces webpack/terser minification issues in production builds
	  in React 18 where minification/obfuscation ends up removing the call of
	  React.startTransition entirely from the first half of the ternary.  Grabbing
	  this exported reference once up front resolves that issue.

	  See https://github.com/remix-run/react-router/issues/10579
	*/
	const START_TRANSITION$1 = "startTransition";
	const startTransitionImpl = React[START_TRANSITION$1];
	/**
	 * A `<Router>` that stores all entries in memory.
	 *
	 * @see https://reactrouter.com/v6/router-components/memory-router
	 */
	function MemoryRouter(_ref3) {
	  let {
	    basename,
	    children,
	    initialEntries,
	    initialIndex,
	    future
	  } = _ref3;
	  let historyRef = react.useRef();
	  if (historyRef.current == null) {
	    historyRef.current = createMemoryHistory({
	      initialEntries,
	      initialIndex,
	      v5Compat: true
	    });
	  }
	  let history = historyRef.current;
	  let [state, setStateImpl] = react.useState({
	    action: history.action,
	    location: history.location
	  });
	  let {
	    v7_startTransition
	  } = future || {};
	  let setState = react.useCallback(newState => {
	    v7_startTransition && startTransitionImpl ? startTransitionImpl(() => setStateImpl(newState)) : setStateImpl(newState);
	  }, [setStateImpl, v7_startTransition]);
	  react.useLayoutEffect(() => history.listen(setState), [history, setState]);
	  react.useEffect(() => logV6DeprecationWarnings(future), [future]);
	  return /*#__PURE__*/react.createElement(Router, {
	    basename: basename,
	    children: children,
	    location: state.location,
	    navigationType: state.action,
	    navigator: history,
	    future: future
	  });
	}
	/**
	 * Declares an element that should be rendered at a certain URL path.
	 *
	 * @see https://reactrouter.com/v6/components/route
	 */
	function Route(_props) {
	  invariant(false);
	}
	/**
	 * Provides location context for the rest of the app.
	 *
	 * Note: You usually won't render a `<Router>` directly. Instead, you'll render a
	 * router that is more specific to your environment such as a `<BrowserRouter>`
	 * in web browsers or a `<StaticRouter>` for server rendering.
	 *
	 * @see https://reactrouter.com/v6/router-components/router
	 */
	function Router(_ref5) {
	  let {
	    basename: basenameProp = "/",
	    children = null,
	    location: locationProp,
	    navigationType = Action.Pop,
	    navigator,
	    static: staticProp = false,
	    future
	  } = _ref5;
	  !!useInRouterContext() ? invariant(false) : void 0;

	  // Preserve trailing slashes on basename, so we can let the user control
	  // the enforcement of trailing slashes throughout the app
	  let basename = basenameProp.replace(/^\/*/, "/");
	  let navigationContext = react.useMemo(() => ({
	    basename,
	    navigator,
	    static: staticProp,
	    future: _extends$2({
	      v7_relativeSplatPath: false
	    }, future)
	  }), [basename, future, navigator, staticProp]);
	  if (typeof locationProp === "string") {
	    locationProp = parsePath(locationProp);
	  }
	  let {
	    pathname = "/",
	    search = "",
	    hash = "",
	    state = null,
	    key = "default"
	  } = locationProp;
	  let locationContext = react.useMemo(() => {
	    let trailingPathname = stripBasename(pathname, basename);
	    if (trailingPathname == null) {
	      return null;
	    }
	    return {
	      location: {
	        pathname: trailingPathname,
	        search,
	        hash,
	        state,
	        key
	      },
	      navigationType
	    };
	  }, [basename, pathname, search, hash, state, key, navigationType]);
	  if (locationContext == null) {
	    return null;
	  }
	  return /*#__PURE__*/react.createElement(NavigationContext.Provider, {
	    value: navigationContext
	  }, /*#__PURE__*/react.createElement(LocationContext.Provider, {
	    children: children,
	    value: locationContext
	  }));
	}
	/**
	 * A container for a nested tree of `<Route>` elements that renders the branch
	 * that best matches the current location.
	 *
	 * @see https://reactrouter.com/v6/components/routes
	 */
	function Routes(_ref6) {
	  let {
	    children,
	    location
	  } = _ref6;
	  return useRoutes(createRoutesFromChildren(children), location);
	}
	new Promise(() => {});

	///////////////////////////////////////////////////////////////////////////////
	// UTILS
	///////////////////////////////////////////////////////////////////////////////

	/**
	 * Creates a route config from a React "children" object, which is usually
	 * either a `<Route>` element or an array of them. Used internally by
	 * `<Routes>` to create a route config from its children.
	 *
	 * @see https://reactrouter.com/v6/utils/create-routes-from-children
	 */
	function createRoutesFromChildren(children, parentPath) {
	  if (parentPath === void 0) {
	    parentPath = [];
	  }
	  let routes = [];
	  react.Children.forEach(children, (element, index) => {
	    if (! /*#__PURE__*/react.isValidElement(element)) {
	      // Ignore non-elements. This allows people to more easily inline
	      // conditionals in their route config.
	      return;
	    }
	    let treePath = [...parentPath, index];
	    if (element.type === react.Fragment) {
	      // Transparently support React.Fragment and its children.
	      routes.push.apply(routes, createRoutesFromChildren(element.props.children, treePath));
	      return;
	    }
	    !(element.type === Route) ? invariant(false) : void 0;
	    !(!element.props.index || !element.props.children) ? invariant(false) : void 0;
	    let route = {
	      id: element.props.id || treePath.join("-"),
	      caseSensitive: element.props.caseSensitive,
	      element: element.props.element,
	      Component: element.props.Component,
	      index: element.props.index,
	      path: element.props.path,
	      loader: element.props.loader,
	      action: element.props.action,
	      errorElement: element.props.errorElement,
	      ErrorBoundary: element.props.ErrorBoundary,
	      hasErrorBoundary: element.props.ErrorBoundary != null || element.props.errorElement != null,
	      shouldRevalidate: element.props.shouldRevalidate,
	      handle: element.props.handle,
	      lazy: element.props.lazy
	    };
	    if (element.props.children) {
	      route.children = createRoutesFromChildren(element.props.children, treePath);
	    }
	    routes.push(route);
	  });
	  return routes;
	}

	const common = {
	  black: '#000',
	  white: '#fff'
	};
	var common$1 = common;

	const red = {
	  50: '#ffebee',
	  100: '#ffcdd2',
	  200: '#ef9a9a',
	  300: '#e57373',
	  400: '#ef5350',
	  500: '#f44336',
	  600: '#e53935',
	  700: '#d32f2f',
	  800: '#c62828',
	  900: '#b71c1c',
	  A100: '#ff8a80',
	  A200: '#ff5252',
	  A400: '#ff1744',
	  A700: '#d50000'
	};
	var red$1 = red;

	const purple = {
	  50: '#f3e5f5',
	  100: '#e1bee7',
	  200: '#ce93d8',
	  300: '#ba68c8',
	  400: '#ab47bc',
	  500: '#9c27b0',
	  600: '#8e24aa',
	  700: '#7b1fa2',
	  800: '#6a1b9a',
	  900: '#4a148c',
	  A100: '#ea80fc',
	  A200: '#e040fb',
	  A400: '#d500f9',
	  A700: '#aa00ff'
	};
	var purple$1 = purple;

	const blue = {
	  50: '#e3f2fd',
	  100: '#bbdefb',
	  200: '#90caf9',
	  300: '#64b5f6',
	  400: '#42a5f5',
	  500: '#2196f3',
	  600: '#1e88e5',
	  700: '#1976d2',
	  800: '#1565c0',
	  900: '#0d47a1',
	  A100: '#82b1ff',
	  A200: '#448aff',
	  A400: '#2979ff',
	  A700: '#2962ff'
	};
	var blue$1 = blue;

	const lightBlue = {
	  50: '#e1f5fe',
	  100: '#b3e5fc',
	  200: '#81d4fa',
	  300: '#4fc3f7',
	  400: '#29b6f6',
	  500: '#03a9f4',
	  600: '#039be5',
	  700: '#0288d1',
	  800: '#0277bd',
	  900: '#01579b',
	  A100: '#80d8ff',
	  A200: '#40c4ff',
	  A400: '#00b0ff',
	  A700: '#0091ea'
	};
	var lightBlue$1 = lightBlue;

	const green = {
	  50: '#e8f5e9',
	  100: '#c8e6c9',
	  200: '#a5d6a7',
	  300: '#81c784',
	  400: '#66bb6a',
	  500: '#4caf50',
	  600: '#43a047',
	  700: '#388e3c',
	  800: '#2e7d32',
	  900: '#1b5e20',
	  A100: '#b9f6ca',
	  A200: '#69f0ae',
	  A400: '#00e676',
	  A700: '#00c853'
	};
	var green$1 = green;

	const orange = {
	  50: '#fff3e0',
	  100: '#ffe0b2',
	  200: '#ffcc80',
	  300: '#ffb74d',
	  400: '#ffa726',
	  500: '#ff9800',
	  600: '#fb8c00',
	  700: '#f57c00',
	  800: '#ef6c00',
	  900: '#e65100',
	  A100: '#ffd180',
	  A200: '#ffab40',
	  A400: '#ff9100',
	  A700: '#ff6d00'
	};
	var orange$1 = orange;

	const grey$1 = {
	  50: '#fafafa',
	  100: '#f5f5f5',
	  200: '#eeeeee',
	  300: '#e0e0e0',
	  400: '#bdbdbd',
	  500: '#9e9e9e',
	  600: '#757575',
	  700: '#616161',
	  800: '#424242',
	  900: '#212121',
	  A100: '#f5f5f5',
	  A200: '#eeeeee',
	  A400: '#bdbdbd',
	  A700: '#616161'
	};
	var grey$2 = grey$1;

	/**
	 * WARNING: Don't import this directly.
	 * Use `MuiError` from `@mui/internal-babel-macros/MuiError.macro` instead.
	 * @param {number} code
	 */
	function formatMuiErrorMessage$1(code) {
	  // Apply babel-plugin-transform-template-literals in loose mode
	  // loose mode is safe if we're concatenating primitives
	  // see https://babeljs.io/docs/en/babel-plugin-transform-template-literals#loose
	  /* eslint-disable prefer-template */
	  let url = 'https://mui.com/production-error/?code=' + code;
	  for (let i = 1; i < arguments.length; i += 1) {
	    // rest params over-transpile for this case
	    // eslint-disable-next-line prefer-rest-params
	    url += '&args[]=' + encodeURIComponent(arguments[i]);
	  }
	  return 'Minified MUI error #' + code + '; visit ' + url + ' for the full message.';
	  /* eslint-enable prefer-template */
	}

	var formatMuiErrorMessage = /*#__PURE__*/Object.freeze({
		__proto__: null,
		'default': formatMuiErrorMessage$1
	});

	var THEME_ID = '$$material';

	function _extends$1() {
	  return _extends$1 = Object.assign ? Object.assign.bind() : function (n) {
	    for (var e = 1; e < arguments.length; e++) {
	      var t = arguments[e];
	      for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]);
	    }
	    return n;
	  }, _extends$1.apply(null, arguments);
	}

	function _objectWithoutPropertiesLoose$1(r, e) {
	  if (null == r) return {};
	  var t = {};
	  for (var n in r) if ({}.hasOwnProperty.call(r, n)) {
	    if (-1 !== e.indexOf(n)) continue;
	    t[n] = r[n];
	  }
	  return t;
	}

	var isDevelopment$3 = false;

	/*

	Based off glamor's StyleSheet, thanks Sunil ❤️

	high performance StyleSheet for css-in-js systems

	- uses multiple style tags behind the scenes for millions of rules
	- uses `insertRule` for appending in production for *much* faster performance

	// usage

	import { StyleSheet } from '@emotion/sheet'

	let styleSheet = new StyleSheet({ key: '', container: document.head })

	styleSheet.insert('#box { border: 1px solid red; }')
	- appends a css rule into the stylesheet

	styleSheet.flush()
	- empties the stylesheet of all its contents

	*/

	function sheetForTag(tag) {
	  if (tag.sheet) {
	    return tag.sheet;
	  } // this weirdness brought to you by firefox

	  /* istanbul ignore next */

	  for (var i = 0; i < document.styleSheets.length; i++) {
	    if (document.styleSheets[i].ownerNode === tag) {
	      return document.styleSheets[i];
	    }
	  } // this function should always return with a value
	  // TS can't understand it though so we make it stop complaining here

	  return undefined;
	}
	function createStyleElement(options) {
	  var tag = document.createElement('style');
	  tag.setAttribute('data-emotion', options.key);
	  if (options.nonce !== undefined) {
	    tag.setAttribute('nonce', options.nonce);
	  }
	  tag.appendChild(document.createTextNode(''));
	  tag.setAttribute('data-s', '');
	  return tag;
	}
	var StyleSheet = /*#__PURE__*/function () {
	  // Using Node instead of HTMLElement since container may be a ShadowRoot
	  function StyleSheet(options) {
	    var _this = this;
	    this._insertTag = function (tag) {
	      var before;
	      if (_this.tags.length === 0) {
	        if (_this.insertionPoint) {
	          before = _this.insertionPoint.nextSibling;
	        } else if (_this.prepend) {
	          before = _this.container.firstChild;
	        } else {
	          before = _this.before;
	        }
	      } else {
	        before = _this.tags[_this.tags.length - 1].nextSibling;
	      }
	      _this.container.insertBefore(tag, before);
	      _this.tags.push(tag);
	    };
	    this.isSpeedy = options.speedy === undefined ? !isDevelopment$3 : options.speedy;
	    this.tags = [];
	    this.ctr = 0;
	    this.nonce = options.nonce; // key is the value of the data-emotion attribute, it's used to identify different sheets

	    this.key = options.key;
	    this.container = options.container;
	    this.prepend = options.prepend;
	    this.insertionPoint = options.insertionPoint;
	    this.before = null;
	  }
	  var _proto = StyleSheet.prototype;
	  _proto.hydrate = function hydrate(nodes) {
	    nodes.forEach(this._insertTag);
	  };
	  _proto.insert = function insert(rule) {
	    // the max length is how many rules we have per style tag, it's 65000 in speedy mode
	    // it's 1 in dev because we insert source maps that map a single rule to a location
	    // and you can only have one source map per style tag
	    if (this.ctr % (this.isSpeedy ? 65000 : 1) === 0) {
	      this._insertTag(createStyleElement(this));
	    }
	    var tag = this.tags[this.tags.length - 1];
	    if (this.isSpeedy) {
	      var sheet = sheetForTag(tag);
	      try {
	        // this is the ultrafast version, works across browsers
	        // the big drawback is that the css won't be editable in devtools
	        sheet.insertRule(rule, sheet.cssRules.length);
	      } catch (e) {}
	    } else {
	      tag.appendChild(document.createTextNode(rule));
	    }
	    this.ctr++;
	  };
	  _proto.flush = function flush() {
	    this.tags.forEach(function (tag) {
	      var _tag$parentNode;
	      return (_tag$parentNode = tag.parentNode) == null ? void 0 : _tag$parentNode.removeChild(tag);
	    });
	    this.tags = [];
	    this.ctr = 0;
	  };
	  return StyleSheet;
	}();

	var e$1 = "-ms-";
	var r$2 = "-moz-";
	var a = "-webkit-";
	var n$1 = "comm";
	var c$1 = "rule";
	var s = "decl";
	var i = "@import";
	var h$1 = "@keyframes";
	var $ = "@layer";
	var g$1 = Math.abs;
	var k$1 = String.fromCharCode;
	var m$1 = Object.assign;
	function x$1(e, r) {
	  return O(e, 0) ^ 45 ? (((r << 2 ^ O(e, 0)) << 2 ^ O(e, 1)) << 2 ^ O(e, 2)) << 2 ^ O(e, 3) : 0;
	}
	function y$1(e) {
	  return e.trim();
	}
	function j(e, r) {
	  return (e = r.exec(e)) ? e[0] : e;
	}
	function z$1(e, r, a) {
	  return e.replace(r, a);
	}
	function C(e, r) {
	  return e.indexOf(r);
	}
	function O(e, r) {
	  return e.charCodeAt(r) | 0;
	}
	function A$1(e, r, a) {
	  return e.slice(r, a);
	}
	function M(e) {
	  return e.length;
	}
	function S(e) {
	  return e.length;
	}
	function q$1(e, r) {
	  return r.push(e), e;
	}
	function B(e, r) {
	  return e.map(r).join("");
	}
	var D = 1;
	var E = 1;
	var F = 0;
	var G = 0;
	var H = 0;
	var I = "";
	function J(e, r, a, n, c, s, t) {
	  return {
	    value: e,
	    root: r,
	    parent: a,
	    type: n,
	    props: c,
	    children: s,
	    line: D,
	    column: E,
	    length: t,
	    return: ""
	  };
	}
	function K(e, r) {
	  return m$1(J("", null, null, "", null, null, 0), e, {
	    length: -e.length
	  }, r);
	}
	function L() {
	  return H;
	}
	function N() {
	  H = G > 0 ? O(I, --G) : 0;
	  if (E--, H === 10) E = 1, D--;
	  return H;
	}
	function P() {
	  H = G < F ? O(I, G++) : 0;
	  if (E++, H === 10) E = 1, D++;
	  return H;
	}
	function Q() {
	  return O(I, G);
	}
	function R() {
	  return G;
	}
	function T(e, r) {
	  return A$1(I, e, r);
	}
	function U(e) {
	  switch (e) {
	    case 0:
	    case 9:
	    case 10:
	    case 13:
	    case 32:
	      return 5;
	    case 33:
	    case 43:
	    case 44:
	    case 47:
	    case 62:
	    case 64:
	    case 126:
	    case 59:
	    case 123:
	    case 125:
	      return 4;
	    case 58:
	      return 3;
	    case 34:
	    case 39:
	    case 40:
	    case 91:
	      return 2;
	    case 41:
	    case 93:
	      return 1;
	  }
	  return 0;
	}
	function V(e) {
	  return D = E = 1, F = M(I = e), G = 0, [];
	}
	function W(e) {
	  return I = "", e;
	}
	function X(e) {
	  return y$1(T(G - 1, re(e === 91 ? e + 2 : e === 40 ? e + 1 : e)));
	}
	function Z(e) {
	  while (H = Q()) if (H < 33) P();else break;
	  return U(e) > 2 || U(H) > 3 ? "" : " ";
	}
	function ee(e, r) {
	  while (--r && P()) if (H < 48 || H > 102 || H > 57 && H < 65 || H > 70 && H < 97) break;
	  return T(e, R() + (r < 6 && Q() == 32 && P() == 32));
	}
	function re(e) {
	  while (P()) switch (H) {
	    case e:
	      return G;
	    case 34:
	    case 39:
	      if (e !== 34 && e !== 39) re(H);
	      break;
	    case 40:
	      if (e === 41) re(e);
	      break;
	    case 92:
	      P();
	      break;
	  }
	  return G;
	}
	function ae(e, r) {
	  while (P()) if (e + H === 47 + 10) break;else if (e + H === 42 + 42 && Q() === 47) break;
	  return "/*" + T(r, G - 1) + "*" + k$1(e === 47 ? e : P());
	}
	function ne(e) {
	  while (!U(Q())) P();
	  return T(e, G);
	}
	function ce(e) {
	  return W(se("", null, null, null, [""], e = V(e), 0, [0], e));
	}
	function se(e, r, a, n, c, s, t, u, i) {
	  var f = 0;
	  var o = 0;
	  var l = t;
	  var v = 0;
	  var p = 0;
	  var h = 0;
	  var b = 1;
	  var w = 1;
	  var d = 1;
	  var $ = 0;
	  var g = "";
	  var m = c;
	  var x = s;
	  var y = n;
	  var j = g;
	  while (w) switch (h = $, $ = P()) {
	    case 40:
	      if (h != 108 && O(j, l - 1) == 58) {
	        if (C(j += z$1(X($), "&", "&\f"), "&\f") != -1) d = -1;
	        break;
	      }
	    case 34:
	    case 39:
	    case 91:
	      j += X($);
	      break;
	    case 9:
	    case 10:
	    case 13:
	    case 32:
	      j += Z(h);
	      break;
	    case 92:
	      j += ee(R() - 1, 7);
	      continue;
	    case 47:
	      switch (Q()) {
	        case 42:
	        case 47:
	          q$1(ue(ae(P(), R()), r, a), i);
	          break;
	        default:
	          j += "/";
	      }
	      break;
	    case 123 * b:
	      u[f++] = M(j) * d;
	    case 125 * b:
	    case 59:
	    case 0:
	      switch ($) {
	        case 0:
	        case 125:
	          w = 0;
	        case 59 + o:
	          if (d == -1) j = z$1(j, /\f/g, "");
	          if (p > 0 && M(j) - l) q$1(p > 32 ? ie(j + ";", n, a, l - 1) : ie(z$1(j, " ", "") + ";", n, a, l - 2), i);
	          break;
	        case 59:
	          j += ";";
	        default:
	          q$1(y = te(j, r, a, f, o, c, u, g, m = [], x = [], l), s);
	          if ($ === 123) if (o === 0) se(j, r, y, y, m, s, l, u, x);else switch (v === 99 && O(j, 3) === 110 ? 100 : v) {
	            case 100:
	            case 108:
	            case 109:
	            case 115:
	              se(e, y, y, n && q$1(te(e, y, y, 0, 0, c, u, g, c, m = [], l), x), c, x, l, u, n ? m : x);
	              break;
	            default:
	              se(j, y, y, y, [""], x, 0, u, x);
	          }
	      }
	      f = o = p = 0, b = d = 1, g = j = "", l = t;
	      break;
	    case 58:
	      l = 1 + M(j), p = h;
	    default:
	      if (b < 1) if ($ == 123) --b;else if ($ == 125 && b++ == 0 && N() == 125) continue;
	      switch (j += k$1($), $ * b) {
	        case 38:
	          d = o > 0 ? 1 : (j += "\f", -1);
	          break;
	        case 44:
	          u[f++] = (M(j) - 1) * d, d = 1;
	          break;
	        case 64:
	          if (Q() === 45) j += X(P());
	          v = Q(), o = l = M(g = j += ne(R())), $++;
	          break;
	        case 45:
	          if (h === 45 && M(j) == 2) b = 0;
	      }
	  }
	  return s;
	}
	function te(e, r, a, n, s, t, u, i, f, o, l) {
	  var v = s - 1;
	  var p = s === 0 ? t : [""];
	  var h = S(p);
	  for (var b = 0, w = 0, d = 0; b < n; ++b) for (var $ = 0, k = A$1(e, v + 1, v = g$1(w = u[b])), m = e; $ < h; ++$) if (m = y$1(w > 0 ? p[$] + " " + k : z$1(k, /&\f/g, p[$]))) f[d++] = m;
	  return J(e, r, a, s === 0 ? c$1 : i, f, o, l);
	}
	function ue(e, r, a) {
	  return J(e, r, a, n$1, k$1(L()), A$1(e, 2, -2), 0);
	}
	function ie(e, r, a, n) {
	  return J(e, r, a, s, A$1(e, 0, n), A$1(e, n + 1, -1), n);
	}
	function oe(e, r) {
	  var a = "";
	  var n = S(e);
	  for (var c = 0; c < n; c++) a += r(e[c], c, e, r) || "";
	  return a;
	}
	function le(e, r, a, t) {
	  switch (e.type) {
	    case $:
	      if (e.children.length) break;
	    case i:
	    case s:
	      return e.return = e.return || e.value;
	    case n$1:
	      return "";
	    case h$1:
	      return e.return = e.value + "{" + oe(e.children, t) + "}";
	    case c$1:
	      e.value = e.props.join(",");
	  }
	  return M(a = oe(e.children, t)) ? e.return = e.value + "{" + a + "}" : "";
	}
	function ve(e) {
	  var r = S(e);
	  return function (a, n, c, s) {
	    var t = "";
	    for (var u = 0; u < r; u++) t += e[u](a, n, c, s) || "";
	    return t;
	  };
	}
	function pe(e) {
	  return function (r) {
	    if (!r.root) if (r = r.return) e(r);
	  };
	}

	var weakMemoize = function weakMemoize(func) {
	  var cache = new WeakMap();
	  return function (arg) {
	    if (cache.has(arg)) {
	      // Use non-null assertion because we just checked that the cache `has` it
	      // This allows us to remove `undefined` from the return value
	      return cache.get(arg);
	    }
	    var ret = func(arg);
	    cache.set(arg, ret);
	    return ret;
	  };
	};

	function memoize$1(fn) {
	  var cache = Object.create(null);
	  return function (arg) {
	    if (cache[arg] === undefined) cache[arg] = fn(arg);
	    return cache[arg];
	  };
	}

	var isBrowser$5 = typeof document !== 'undefined';
	var identifierWithPointTracking = function identifierWithPointTracking(begin, points, index) {
	  var previous = 0;
	  var character = 0;
	  while (true) {
	    previous = character;
	    character = Q(); // &\f

	    if (previous === 38 && character === 12) {
	      points[index] = 1;
	    }
	    if (U(character)) {
	      break;
	    }
	    P();
	  }
	  return T(begin, G);
	};
	var toRules = function toRules(parsed, points) {
	  // pretend we've started with a comma
	  var index = -1;
	  var character = 44;
	  do {
	    switch (U(character)) {
	      case 0:
	        // &\f
	        if (character === 38 && Q() === 12) {
	          // this is not 100% correct, we don't account for literal sequences here - like for example quoted strings
	          // stylis inserts \f after & to know when & where it should replace this sequence with the context selector
	          // and when it should just concatenate the outer and inner selectors
	          // it's very unlikely for this sequence to actually appear in a different context, so we just leverage this fact here
	          points[index] = 1;
	        }
	        parsed[index] += identifierWithPointTracking(G - 1, points, index);
	        break;
	      case 2:
	        parsed[index] += X(character);
	        break;
	      case 4:
	        // comma
	        if (character === 44) {
	          // colon
	          parsed[++index] = Q() === 58 ? '&\f' : '';
	          points[index] = parsed[index].length;
	          break;
	        }

	      // fallthrough

	      default:
	        parsed[index] += k$1(character);
	    }
	  } while (character = P());
	  return parsed;
	};
	var getRules = function getRules(value, points) {
	  return W(toRules(V(value), points));
	}; // WeakSet would be more appropriate, but only WeakMap is supported in IE11

	var fixedElements = /* #__PURE__ */new WeakMap();
	var compat = function compat(element) {
	  if (element.type !== 'rule' || !element.parent ||
	  // positive .length indicates that this rule contains pseudo
	  // negative .length indicates that this rule has been already prefixed
	  element.length < 1) {
	    return;
	  }
	  var value = element.value;
	  var parent = element.parent;
	  var isImplicitRule = element.column === parent.column && element.line === parent.line;
	  while (parent.type !== 'rule') {
	    parent = parent.parent;
	    if (!parent) return;
	  } // short-circuit for the simplest case

	  if (element.props.length === 1 && value.charCodeAt(0) !== 58
	  /* colon */ && !fixedElements.get(parent)) {
	    return;
	  } // if this is an implicitly inserted rule (the one eagerly inserted at the each new nested level)
	  // then the props has already been manipulated beforehand as they that array is shared between it and its "rule parent"

	  if (isImplicitRule) {
	    return;
	  }
	  fixedElements.set(element, true);
	  var points = [];
	  var rules = getRules(value, points);
	  var parentRules = parent.props;
	  for (var i = 0, k = 0; i < rules.length; i++) {
	    for (var j = 0; j < parentRules.length; j++, k++) {
	      element.props[k] = points[i] ? rules[i].replace(/&\f/g, parentRules[j]) : parentRules[j] + " " + rules[i];
	    }
	  }
	};
	var removeLabel = function removeLabel(element) {
	  if (element.type === 'decl') {
	    var value = element.value;
	    if (
	    // charcode for l
	    value.charCodeAt(0) === 108 &&
	    // charcode for b
	    value.charCodeAt(2) === 98) {
	      // this ignores label
	      element["return"] = '';
	      element.value = '';
	    }
	  }
	};

	/* eslint-disable no-fallthrough */

	function prefix$1(value, length) {
	  switch (x$1(value, length)) {
	    // color-adjust
	    case 5103:
	      return a + 'print-' + value + value;
	    // animation, animation-(delay|direction|duration|fill-mode|iteration-count|name|play-state|timing-function)

	    case 5737:
	    case 4201:
	    case 3177:
	    case 3433:
	    case 1641:
	    case 4457:
	    case 2921: // text-decoration, filter, clip-path, backface-visibility, column, box-decoration-break

	    case 5572:
	    case 6356:
	    case 5844:
	    case 3191:
	    case 6645:
	    case 3005: // mask, mask-image, mask-(mode|clip|size), mask-(repeat|origin), mask-position, mask-composite,

	    case 6391:
	    case 5879:
	    case 5623:
	    case 6135:
	    case 4599:
	    case 4855: // background-clip, columns, column-(count|fill|gap|rule|rule-color|rule-style|rule-width|span|width)

	    case 4215:
	    case 6389:
	    case 5109:
	    case 5365:
	    case 5621:
	    case 3829:
	      return a + value + value;
	    // appearance, user-select, transform, hyphens, text-size-adjust

	    case 5349:
	    case 4246:
	    case 4810:
	    case 6968:
	    case 2756:
	      return a + value + r$2 + value + e$1 + value + value;
	    // flex, flex-direction

	    case 6828:
	    case 4268:
	      return a + value + e$1 + value + value;
	    // order

	    case 6165:
	      return a + value + e$1 + 'flex-' + value + value;
	    // align-items

	    case 5187:
	      return a + value + z$1(value, /(\w+).+(:[^]+)/, a + 'box-$1$2' + e$1 + 'flex-$1$2') + value;
	    // align-self

	    case 5443:
	      return a + value + e$1 + 'flex-item-' + z$1(value, /flex-|-self/, '') + value;
	    // align-content

	    case 4675:
	      return a + value + e$1 + 'flex-line-pack' + z$1(value, /align-content|flex-|-self/, '') + value;
	    // flex-shrink

	    case 5548:
	      return a + value + e$1 + z$1(value, 'shrink', 'negative') + value;
	    // flex-basis

	    case 5292:
	      return a + value + e$1 + z$1(value, 'basis', 'preferred-size') + value;
	    // flex-grow

	    case 6060:
	      return a + 'box-' + z$1(value, '-grow', '') + a + value + e$1 + z$1(value, 'grow', 'positive') + value;
	    // transition

	    case 4554:
	      return a + z$1(value, /([^-])(transform)/g, '$1' + a + '$2') + value;
	    // cursor

	    case 6187:
	      return z$1(z$1(z$1(value, /(zoom-|grab)/, a + '$1'), /(image-set)/, a + '$1'), value, '') + value;
	    // background, background-image

	    case 5495:
	    case 3959:
	      return z$1(value, /(image-set\([^]*)/, a + '$1' + '$`$1');
	    // justify-content

	    case 4968:
	      return z$1(z$1(value, /(.+:)(flex-)?(.*)/, a + 'box-pack:$3' + e$1 + 'flex-pack:$3'), /s.+-b[^;]+/, 'justify') + a + value + value;
	    // (margin|padding)-inline-(start|end)

	    case 4095:
	    case 3583:
	    case 4068:
	    case 2532:
	      return z$1(value, /(.+)-inline(.+)/, a + '$1$2') + value;
	    // (min|max)?(width|height|inline-size|block-size)

	    case 8116:
	    case 7059:
	    case 5753:
	    case 5535:
	    case 5445:
	    case 5701:
	    case 4933:
	    case 4677:
	    case 5533:
	    case 5789:
	    case 5021:
	    case 4765:
	      // stretch, max-content, min-content, fill-available
	      if (M(value) - 1 - length > 6) switch (O(value, length + 1)) {
	        // (m)ax-content, (m)in-content
	        case 109:
	          // -
	          if (O(value, length + 4) !== 45) break;
	        // (f)ill-available, (f)it-content

	        case 102:
	          return z$1(value, /(.+:)(.+)-([^]+)/, '$1' + a + '$2-$3' + '$1' + r$2 + (O(value, length + 3) == 108 ? '$3' : '$2-$3')) + value;
	        // (s)tretch

	        case 115:
	          return ~C(value, 'stretch') ? prefix$1(z$1(value, 'stretch', 'fill-available'), length) + value : value;
	      }
	      break;
	    // position: sticky

	    case 4949:
	      // (s)ticky?
	      if (O(value, length + 1) !== 115) break;
	    // display: (flex|inline-flex)

	    case 6444:
	      switch (O(value, M(value) - 3 - (~C(value, '!important') && 10))) {
	        // stic(k)y
	        case 107:
	          return z$1(value, ':', ':' + a) + value;
	        // (inline-)?fl(e)x

	        case 101:
	          return z$1(value, /(.+:)([^;!]+)(;|!.+)?/, '$1' + a + (O(value, 14) === 45 ? 'inline-' : '') + 'box$3' + '$1' + a + '$2$3' + '$1' + e$1 + '$2box$3') + value;
	      }
	      break;
	    // writing-mode

	    case 5936:
	      switch (O(value, length + 11)) {
	        // vertical-l(r)
	        case 114:
	          return a + value + e$1 + z$1(value, /[svh]\w+-[tblr]{2}/, 'tb') + value;
	        // vertical-r(l)

	        case 108:
	          return a + value + e$1 + z$1(value, /[svh]\w+-[tblr]{2}/, 'tb-rl') + value;
	        // horizontal(-)tb

	        case 45:
	          return a + value + e$1 + z$1(value, /[svh]\w+-[tblr]{2}/, 'lr') + value;
	      }
	      return a + value + e$1 + value + value;
	  }
	  return value;
	}
	var prefixer = function prefixer(element, index, children, callback) {
	  if (element.length > -1) if (!element["return"]) switch (element.type) {
	    case s:
	      element["return"] = prefix$1(element.value, element.length);
	      break;
	    case h$1:
	      return oe([K(element, {
	        value: z$1(element.value, '@', '@' + a)
	      })], callback);
	    case c$1:
	      if (element.length) return B(element.props, function (value) {
	        switch (j(value, /(::plac\w+|:read-\w+)/)) {
	          // :read-(only|write)
	          case ':read-only':
	          case ':read-write':
	            return oe([K(element, {
	              props: [z$1(value, /:(read-\w+)/, ':' + r$2 + '$1')]
	            })], callback);
	          // :placeholder

	          case '::placeholder':
	            return oe([K(element, {
	              props: [z$1(value, /:(plac\w+)/, ':' + a + 'input-$1')]
	            }), K(element, {
	              props: [z$1(value, /:(plac\w+)/, ':' + r$2 + '$1')]
	            }), K(element, {
	              props: [z$1(value, /:(plac\w+)/, e$1 + 'input-$1')]
	            })], callback);
	        }
	        return '';
	      });
	  }
	};
	var getServerStylisCache = isBrowser$5 ? undefined : weakMemoize(function () {
	  return memoize$1(function () {
	    return {};
	  });
	});
	var defaultStylisPlugins = [prefixer];
	var createCache = function createCache(options) {
	  var key = options.key;
	  if (isBrowser$5 && key === 'css') {
	    var ssrStyles = document.querySelectorAll("style[data-emotion]:not([data-s])"); // get SSRed styles out of the way of React's hydration
	    // document.head is a safe place to move them to(though note document.head is not necessarily the last place they will be)
	    // note this very very intentionally targets all style elements regardless of the key to ensure
	    // that creating a cache works inside of render of a React component

	    Array.prototype.forEach.call(ssrStyles, function (node) {
	      // we want to only move elements which have a space in the data-emotion attribute value
	      // because that indicates that it is an Emotion 11 server-side rendered style elements
	      // while we will already ignore Emotion 11 client-side inserted styles because of the :not([data-s]) part in the selector
	      // Emotion 10 client-side inserted styles did not have data-s (but importantly did not have a space in their data-emotion attributes)
	      // so checking for the space ensures that loading Emotion 11 after Emotion 10 has inserted some styles
	      // will not result in the Emotion 10 styles being destroyed
	      var dataEmotionAttribute = node.getAttribute('data-emotion');
	      if (dataEmotionAttribute.indexOf(' ') === -1) {
	        return;
	      }
	      document.head.appendChild(node);
	      node.setAttribute('data-s', '');
	    });
	  }
	  var stylisPlugins = options.stylisPlugins || defaultStylisPlugins;
	  var inserted = {};
	  var container;
	  var nodesToHydrate = [];
	  if (isBrowser$5) {
	    container = options.container || document.head;
	    Array.prototype.forEach.call(
	    // this means we will ignore elements which don't have a space in them which
	    // means that the style elements we're looking at are only Emotion 11 server-rendered style elements
	    document.querySelectorAll("style[data-emotion^=\"" + key + " \"]"), function (node) {
	      var attrib = node.getAttribute("data-emotion").split(' ');
	      for (var i = 1; i < attrib.length; i++) {
	        inserted[attrib[i]] = true;
	      }
	      nodesToHydrate.push(node);
	    });
	  }
	  var _insert;
	  var omnipresentPlugins = [compat, removeLabel];
	  if (!getServerStylisCache) {
	    var currentSheet;
	    var finalizingPlugins = [le, pe(function (rule) {
	      currentSheet.insert(rule);
	    })];
	    var serializer = ve(omnipresentPlugins.concat(stylisPlugins, finalizingPlugins));
	    var stylis = function stylis(styles) {
	      return oe(ce(styles), serializer);
	    };
	    _insert = function insert(selector, serialized, sheet, shouldCache) {
	      currentSheet = sheet;
	      stylis(selector ? selector + "{" + serialized.styles + "}" : serialized.styles);
	      if (shouldCache) {
	        cache.inserted[serialized.name] = true;
	      }
	    };
	  } else {
	    var _finalizingPlugins = [le];
	    var _serializer = ve(omnipresentPlugins.concat(stylisPlugins, _finalizingPlugins));
	    var _stylis = function _stylis(styles) {
	      return oe(ce(styles), _serializer);
	    };
	    var serverStylisCache = getServerStylisCache(stylisPlugins)(key);
	    var getRules = function getRules(selector, serialized) {
	      var name = serialized.name;
	      if (serverStylisCache[name] === undefined) {
	        serverStylisCache[name] = _stylis(selector ? selector + "{" + serialized.styles + "}" : serialized.styles);
	      }
	      return serverStylisCache[name];
	    };
	    _insert = function _insert(selector, serialized, sheet, shouldCache) {
	      var name = serialized.name;
	      var rules = getRules(selector, serialized);
	      if (cache.compat === undefined) {
	        // in regular mode, we don't set the styles on the inserted cache
	        // since we don't need to and that would be wasting memory
	        // we return them so that they are rendered in a style tag
	        if (shouldCache) {
	          cache.inserted[name] = true;
	        }
	        return rules;
	      } else {
	        // in compat mode, we put the styles on the inserted cache so
	        // that emotion-server can pull out the styles
	        // except when we don't want to cache it which was in Global but now
	        // is nowhere but we don't want to do a major right now
	        // and just in case we're going to leave the case here
	        // it's also not affecting client side bundle size
	        // so it's really not a big deal
	        if (shouldCache) {
	          cache.inserted[name] = rules;
	        } else {
	          return rules;
	        }
	      }
	    };
	  }
	  var cache = {
	    key: key,
	    sheet: new StyleSheet({
	      key: key,
	      container: container,
	      nonce: options.nonce,
	      speedy: options.speedy,
	      prepend: options.prepend,
	      insertionPoint: options.insertionPoint
	    }),
	    nonce: options.nonce,
	    inserted: inserted,
	    registered: {},
	    insert: _insert
	  };
	  cache.sheet.hydrate(nodesToHydrate);
	  return cache;
	};

	/** @license React v16.13.1
	 * react-is.production.min.js
	 *
	 * Copyright (c) Facebook, Inc. and its affiliates.
	 *
	 * This source code is licensed under the MIT license found in the
	 * LICENSE file in the root directory of this source tree.
	 */

	var b = "function" === typeof Symbol && Symbol.for,
	  c = b ? Symbol.for("react.element") : 60103,
	  d = b ? Symbol.for("react.portal") : 60106,
	  e = b ? Symbol.for("react.fragment") : 60107,
	  f = b ? Symbol.for("react.strict_mode") : 60108,
	  g = b ? Symbol.for("react.profiler") : 60114,
	  h = b ? Symbol.for("react.provider") : 60109,
	  k = b ? Symbol.for("react.context") : 60110,
	  l = b ? Symbol.for("react.async_mode") : 60111,
	  m = b ? Symbol.for("react.concurrent_mode") : 60111,
	  n = b ? Symbol.for("react.forward_ref") : 60112,
	  p = b ? Symbol.for("react.suspense") : 60113,
	  q = b ? Symbol.for("react.suspense_list") : 60120,
	  r$1 = b ? Symbol.for("react.memo") : 60115,
	  t = b ? Symbol.for("react.lazy") : 60116,
	  v = b ? Symbol.for("react.block") : 60121,
	  w = b ? Symbol.for("react.fundamental") : 60117,
	  x = b ? Symbol.for("react.responder") : 60118,
	  y = b ? Symbol.for("react.scope") : 60119;
	function z(a) {
	  if ("object" === typeof a && null !== a) {
	    var u = a.$$typeof;
	    switch (u) {
	      case c:
	        switch (a = a.type, a) {
	          case l:
	          case m:
	          case e:
	          case g:
	          case f:
	          case p:
	            return a;
	          default:
	            switch (a = a && a.$$typeof, a) {
	              case k:
	              case n:
	              case t:
	              case r$1:
	              case h:
	                return a;
	              default:
	                return u;
	            }
	        }
	      case d:
	        return u;
	    }
	  }
	}
	function A(a) {
	  return z(a) === m;
	}
	var AsyncMode = l;
	var ConcurrentMode = m;
	var ContextConsumer$1 = k;
	var ContextProvider$1 = h;
	var Element$1 = c;
	var ForwardRef$1 = n;
	var Fragment$1 = e;
	var Lazy$1 = t;
	var Memo$1 = r$1;
	var Portal$1 = d;
	var Profiler$1 = g;
	var StrictMode$1 = f;
	var Suspense$1 = p;
	var isAsyncMode = function (a) {
	  return A(a) || z(a) === l;
	};
	var isConcurrentMode = A;
	var isContextConsumer$1 = function (a) {
	  return z(a) === k;
	};
	var isContextProvider$1 = function (a) {
	  return z(a) === h;
	};
	var isElement$1 = function (a) {
	  return "object" === typeof a && null !== a && a.$$typeof === c;
	};
	var isForwardRef$1 = function (a) {
	  return z(a) === n;
	};
	var isFragment$1 = function (a) {
	  return z(a) === e;
	};
	var isLazy$1 = function (a) {
	  return z(a) === t;
	};
	var isMemo$1 = function (a) {
	  return z(a) === r$1;
	};
	var isPortal$1 = function (a) {
	  return z(a) === d;
	};
	var isProfiler$1 = function (a) {
	  return z(a) === g;
	};
	var isStrictMode$1 = function (a) {
	  return z(a) === f;
	};
	var isSuspense$1 = function (a) {
	  return z(a) === p;
	};
	var isValidElementType$1 = function (a) {
	  return "string" === typeof a || "function" === typeof a || a === e || a === m || a === g || a === f || a === p || a === q || "object" === typeof a && null !== a && (a.$$typeof === t || a.$$typeof === r$1 || a.$$typeof === h || a.$$typeof === k || a.$$typeof === n || a.$$typeof === w || a.$$typeof === x || a.$$typeof === y || a.$$typeof === v);
	};
	var typeOf$1 = z;
	var reactIs_production_min = {
	  AsyncMode: AsyncMode,
	  ConcurrentMode: ConcurrentMode,
	  ContextConsumer: ContextConsumer$1,
	  ContextProvider: ContextProvider$1,
	  Element: Element$1,
	  ForwardRef: ForwardRef$1,
	  Fragment: Fragment$1,
	  Lazy: Lazy$1,
	  Memo: Memo$1,
	  Portal: Portal$1,
	  Profiler: Profiler$1,
	  StrictMode: StrictMode$1,
	  Suspense: Suspense$1,
	  isAsyncMode: isAsyncMode,
	  isConcurrentMode: isConcurrentMode,
	  isContextConsumer: isContextConsumer$1,
	  isContextProvider: isContextProvider$1,
	  isElement: isElement$1,
	  isForwardRef: isForwardRef$1,
	  isFragment: isFragment$1,
	  isLazy: isLazy$1,
	  isMemo: isMemo$1,
	  isPortal: isPortal$1,
	  isProfiler: isProfiler$1,
	  isStrictMode: isStrictMode$1,
	  isSuspense: isSuspense$1,
	  isValidElementType: isValidElementType$1,
	  typeOf: typeOf$1
	};

	createCommonjsModule(function (module, exports) {
	});

	var reactIs$1 = createCommonjsModule(function (module) {

	  {
	    module.exports = reactIs_production_min;
	  }
	});

	var FORWARD_REF_STATICS = {
	  '$$typeof': true,
	  render: true,
	  defaultProps: true,
	  displayName: true,
	  propTypes: true
	};
	var MEMO_STATICS = {
	  '$$typeof': true,
	  compare: true,
	  defaultProps: true,
	  displayName: true,
	  propTypes: true,
	  type: true
	};
	var TYPE_STATICS = {};
	TYPE_STATICS[reactIs$1.ForwardRef] = FORWARD_REF_STATICS;
	TYPE_STATICS[reactIs$1.Memo] = MEMO_STATICS;

	var isBrowser$4 = typeof document !== 'undefined';
	function getRegisteredStyles(registered, registeredStyles, classNames) {
	  var rawClassName = '';
	  classNames.split(' ').forEach(function (className) {
	    if (registered[className] !== undefined) {
	      registeredStyles.push(registered[className] + ";");
	    } else if (className) {
	      rawClassName += className + " ";
	    }
	  });
	  return rawClassName;
	}
	var registerStyles = function registerStyles(cache, serialized, isStringTag) {
	  var className = cache.key + "-" + serialized.name;
	  if (
	  // we only need to add the styles to the registered cache if the
	  // class name could be used further down
	  // the tree but if it's a string tag, we know it won't
	  // so we don't have to add it to registered cache.
	  // this improves memory usage since we can avoid storing the whole style string
	  (isStringTag === false ||
	  // we need to always store it if we're in compat mode and
	  // in node since emotion-server relies on whether a style is in
	  // the registered cache to know whether a style is global or not
	  // also, note that this check will be dead code eliminated in the browser
	  isBrowser$4 === false && cache.compat !== undefined) && cache.registered[className] === undefined) {
	    cache.registered[className] = serialized.styles;
	  }
	};
	var insertStyles = function insertStyles(cache, serialized, isStringTag) {
	  registerStyles(cache, serialized, isStringTag);
	  var className = cache.key + "-" + serialized.name;
	  if (cache.inserted[serialized.name] === undefined) {
	    var stylesForSSR = '';
	    var current = serialized;
	    do {
	      var maybeStyles = cache.insert(serialized === current ? "." + className : '', current, cache.sheet, true);
	      if (!isBrowser$4 && maybeStyles !== undefined) {
	        stylesForSSR += maybeStyles;
	      }
	      current = current.next;
	    } while (current !== undefined);
	    if (!isBrowser$4 && stylesForSSR.length !== 0) {
	      return stylesForSSR;
	    }
	  }
	};

	/* eslint-disable */
	// Inspired by https://github.com/garycourt/murmurhash-js
	// Ported from https://github.com/aappleby/smhasher/blob/61a0530f28277f2e850bfc39600ce61d02b518de/src/MurmurHash2.cpp#L37-L86
	function murmur2(str) {
	  // 'm' and 'r' are mixing constants generated offline.
	  // They're not really 'magic', they just happen to work well.
	  // const m = 0x5bd1e995;
	  // const r = 24;
	  // Initialize the hash
	  var h = 0; // Mix 4 bytes at a time into the hash

	  var k,
	    i = 0,
	    len = str.length;
	  for (; len >= 4; ++i, len -= 4) {
	    k = str.charCodeAt(i) & 0xff | (str.charCodeAt(++i) & 0xff) << 8 | (str.charCodeAt(++i) & 0xff) << 16 | (str.charCodeAt(++i) & 0xff) << 24;
	    k = /* Math.imul(k, m): */
	    (k & 0xffff) * 0x5bd1e995 + ((k >>> 16) * 0xe995 << 16);
	    k ^= /* k >>> r: */
	    k >>> 24;
	    h = /* Math.imul(k, m): */
	    (k & 0xffff) * 0x5bd1e995 + ((k >>> 16) * 0xe995 << 16) ^ /* Math.imul(h, m): */
	    (h & 0xffff) * 0x5bd1e995 + ((h >>> 16) * 0xe995 << 16);
	  } // Handle the last few bytes of the input array

	  switch (len) {
	    case 3:
	      h ^= (str.charCodeAt(i + 2) & 0xff) << 16;
	    case 2:
	      h ^= (str.charCodeAt(i + 1) & 0xff) << 8;
	    case 1:
	      h ^= str.charCodeAt(i) & 0xff;
	      h = /* Math.imul(h, m): */
	      (h & 0xffff) * 0x5bd1e995 + ((h >>> 16) * 0xe995 << 16);
	  } // Do a few final mixes of the hash to ensure the last few
	  // bytes are well-incorporated.

	  h ^= h >>> 13;
	  h = /* Math.imul(h, m): */
	  (h & 0xffff) * 0x5bd1e995 + ((h >>> 16) * 0xe995 << 16);
	  return ((h ^ h >>> 15) >>> 0).toString(36);
	}

	var unitlessKeys = {
	  animationIterationCount: 1,
	  aspectRatio: 1,
	  borderImageOutset: 1,
	  borderImageSlice: 1,
	  borderImageWidth: 1,
	  boxFlex: 1,
	  boxFlexGroup: 1,
	  boxOrdinalGroup: 1,
	  columnCount: 1,
	  columns: 1,
	  flex: 1,
	  flexGrow: 1,
	  flexPositive: 1,
	  flexShrink: 1,
	  flexNegative: 1,
	  flexOrder: 1,
	  gridRow: 1,
	  gridRowEnd: 1,
	  gridRowSpan: 1,
	  gridRowStart: 1,
	  gridColumn: 1,
	  gridColumnEnd: 1,
	  gridColumnSpan: 1,
	  gridColumnStart: 1,
	  msGridRow: 1,
	  msGridRowSpan: 1,
	  msGridColumn: 1,
	  msGridColumnSpan: 1,
	  fontWeight: 1,
	  lineHeight: 1,
	  opacity: 1,
	  order: 1,
	  orphans: 1,
	  scale: 1,
	  tabSize: 1,
	  widows: 1,
	  zIndex: 1,
	  zoom: 1,
	  WebkitLineClamp: 1,
	  // SVG-related properties
	  fillOpacity: 1,
	  floodOpacity: 1,
	  stopOpacity: 1,
	  strokeDasharray: 1,
	  strokeDashoffset: 1,
	  strokeMiterlimit: 1,
	  strokeOpacity: 1,
	  strokeWidth: 1
	};

	var isDevelopment$2 = false;
	var hyphenateRegex = /[A-Z]|^ms/g;
	var animationRegex = /_EMO_([^_]+?)_([^]*?)_EMO_/g;
	var isCustomProperty = function isCustomProperty(property) {
	  return property.charCodeAt(1) === 45;
	};
	var isProcessableValue = function isProcessableValue(value) {
	  return value != null && typeof value !== 'boolean';
	};
	var processStyleName = /* #__PURE__ */memoize$1(function (styleName) {
	  return isCustomProperty(styleName) ? styleName : styleName.replace(hyphenateRegex, '-$&').toLowerCase();
	});
	var processStyleValue = function processStyleValue(key, value) {
	  switch (key) {
	    case 'animation':
	    case 'animationName':
	      {
	        if (typeof value === 'string') {
	          return value.replace(animationRegex, function (match, p1, p2) {
	            cursor = {
	              name: p1,
	              styles: p2,
	              next: cursor
	            };
	            return p1;
	          });
	        }
	      }
	  }
	  if (unitlessKeys[key] !== 1 && !isCustomProperty(key) && typeof value === 'number' && value !== 0) {
	    return value + 'px';
	  }
	  return value;
	};
	var noComponentSelectorMessage = 'Component selectors can only be used in conjunction with ' + '@emotion/babel-plugin, the swc Emotion plugin, or another Emotion-aware ' + 'compiler transform.';
	function handleInterpolation(mergedProps, registered, interpolation) {
	  if (interpolation == null) {
	    return '';
	  }
	  var componentSelector = interpolation;
	  if (componentSelector.__emotion_styles !== undefined) {
	    return componentSelector;
	  }
	  switch (typeof interpolation) {
	    case 'boolean':
	      {
	        return '';
	      }
	    case 'object':
	      {
	        var keyframes = interpolation;
	        if (keyframes.anim === 1) {
	          cursor = {
	            name: keyframes.name,
	            styles: keyframes.styles,
	            next: cursor
	          };
	          return keyframes.name;
	        }
	        var serializedStyles = interpolation;
	        if (serializedStyles.styles !== undefined) {
	          var next = serializedStyles.next;
	          if (next !== undefined) {
	            // not the most efficient thing ever but this is a pretty rare case
	            // and there will be very few iterations of this generally
	            while (next !== undefined) {
	              cursor = {
	                name: next.name,
	                styles: next.styles,
	                next: cursor
	              };
	              next = next.next;
	            }
	          }
	          var styles = serializedStyles.styles + ";";
	          return styles;
	        }
	        return createStringFromObject(mergedProps, registered, interpolation);
	      }
	    case 'function':
	      {
	        if (mergedProps !== undefined) {
	          var previousCursor = cursor;
	          var result = interpolation(mergedProps);
	          cursor = previousCursor;
	          return handleInterpolation(mergedProps, registered, result);
	        }
	        break;
	      }
	  } // finalize string values (regular strings and functions interpolated into css calls)

	  var asString = interpolation;
	  if (registered == null) {
	    return asString;
	  }
	  var cached = registered[asString];
	  return cached !== undefined ? cached : asString;
	}
	function createStringFromObject(mergedProps, registered, obj) {
	  var string = '';
	  if (Array.isArray(obj)) {
	    for (var i = 0; i < obj.length; i++) {
	      string += handleInterpolation(mergedProps, registered, obj[i]) + ";";
	    }
	  } else {
	    for (var key in obj) {
	      var value = obj[key];
	      if (typeof value !== 'object') {
	        var asString = value;
	        if (registered != null && registered[asString] !== undefined) {
	          string += key + "{" + registered[asString] + "}";
	        } else if (isProcessableValue(asString)) {
	          string += processStyleName(key) + ":" + processStyleValue(key, asString) + ";";
	        }
	      } else {
	        if (key === 'NO_COMPONENT_SELECTOR' && isDevelopment$2) {
	          throw new Error(noComponentSelectorMessage);
	        }
	        if (Array.isArray(value) && typeof value[0] === 'string' && (registered == null || registered[value[0]] === undefined)) {
	          for (var _i = 0; _i < value.length; _i++) {
	            if (isProcessableValue(value[_i])) {
	              string += processStyleName(key) + ":" + processStyleValue(key, value[_i]) + ";";
	            }
	          }
	        } else {
	          var interpolated = handleInterpolation(mergedProps, registered, value);
	          switch (key) {
	            case 'animation':
	            case 'animationName':
	              {
	                string += processStyleName(key) + ":" + interpolated + ";";
	                break;
	              }
	            default:
	              {
	                string += key + "{" + interpolated + "}";
	              }
	          }
	        }
	      }
	    }
	  }
	  return string;
	}
	var labelPattern = /label:\s*([^\s;{]+)\s*(;|$)/g; // this is the cursor for keyframes
	// keyframes are stored on the SerializedStyles object as a linked list

	var cursor;
	function serializeStyles(args, registered, mergedProps) {
	  if (args.length === 1 && typeof args[0] === 'object' && args[0] !== null && args[0].styles !== undefined) {
	    return args[0];
	  }
	  var stringMode = true;
	  var styles = '';
	  cursor = undefined;
	  var strings = args[0];
	  if (strings == null || strings.raw === undefined) {
	    stringMode = false;
	    styles += handleInterpolation(mergedProps, registered, strings);
	  } else {
	    var asTemplateStringsArr = strings;
	    styles += asTemplateStringsArr[0];
	  } // we start at 1 since we've already handled the first arg

	  for (var i = 1; i < args.length; i++) {
	    styles += handleInterpolation(mergedProps, registered, args[i]);
	    if (stringMode) {
	      var templateStringsArr = strings;
	      styles += templateStringsArr[i];
	    }
	  } // using a global regex with .exec is stateful so lastIndex has to be reset each time

	  labelPattern.lastIndex = 0;
	  var identifierName = '';
	  var match; // https://esbench.com/bench/5b809c2cf2949800a0f61fb5

	  while ((match = labelPattern.exec(styles)) !== null) {
	    identifierName += '-' + match[1];
	  }
	  var name = murmur2(styles) + identifierName;
	  return {
	    name: name,
	    styles: styles,
	    next: cursor
	  };
	}

	var isBrowser$3 = typeof document !== 'undefined';
	var syncFallback = function syncFallback(create) {
	  return create();
	};
	var useInsertionEffect = React['useInsertion' + 'Effect'] ? React['useInsertion' + 'Effect'] : false;
	var useInsertionEffectAlwaysWithSyncFallback = !isBrowser$3 ? syncFallback : useInsertionEffect || syncFallback;
	var useInsertionEffectWithLayoutFallback = useInsertionEffect || react.useLayoutEffect;

	var isDevelopment$1 = false;
	var isBrowser$2 = typeof document !== 'undefined';
	var EmotionCacheContext = /* #__PURE__ */react.createContext(
	// we're doing this to avoid preconstruct's dead code elimination in this one case
	// because this module is primarily intended for the browser and node
	// but it's also required in react native and similar environments sometimes
	// and we could have a special build just for that
	// but this is much easier and the native packages
	// might use a different theme context in the future anyway
	typeof HTMLElement !== 'undefined' ? /* #__PURE__ */createCache({
	  key: 'css'
	}) : null);
	var CacheProvider = EmotionCacheContext.Provider;
	var withEmotionCache = function withEmotionCache(func) {
	  return /*#__PURE__*/react.forwardRef(function (props, ref) {
	    // the cache will never be null in the browser
	    var cache = react.useContext(EmotionCacheContext);
	    return func(props, cache, ref);
	  });
	};
	if (!isBrowser$2) {
	  withEmotionCache = function withEmotionCache(func) {
	    return function (props) {
	      var cache = react.useContext(EmotionCacheContext);
	      if (cache === null) {
	        // yes, we're potentially creating this on every render
	        // it doesn't actually matter though since it's only on the server
	        // so there will only every be a single render
	        // that could change in the future because of suspense and etc. but for now,
	        // this works and i don't want to optimise for a future thing that we aren't sure about
	        cache = createCache({
	          key: 'css'
	        });
	        return /*#__PURE__*/react.createElement(EmotionCacheContext.Provider, {
	          value: cache
	        }, func(props, cache));
	      } else {
	        return func(props, cache);
	      }
	    };
	  };
	}
	var ThemeContext$2 = /* #__PURE__ */react.createContext({});
	var hasOwn = {}.hasOwnProperty;
	var typePropName = '__EMOTION_TYPE_PLEASE_DO_NOT_USE__';
	var createEmotionProps = function createEmotionProps(type, props) {
	  var newProps = {};
	  for (var _key in props) {
	    if (hasOwn.call(props, _key)) {
	      newProps[_key] = props[_key];
	    }
	  }
	  newProps[typePropName] = type; // Runtime labeling is an opt-in feature because:

	  return newProps;
	};
	var Insertion$1 = function Insertion(_ref) {
	  var cache = _ref.cache,
	    serialized = _ref.serialized,
	    isStringTag = _ref.isStringTag;
	  registerStyles(cache, serialized, isStringTag);
	  var rules = useInsertionEffectAlwaysWithSyncFallback(function () {
	    return insertStyles(cache, serialized, isStringTag);
	  });
	  if (!isBrowser$2 && rules !== undefined) {
	    var _ref2;
	    var serializedNames = serialized.name;
	    var next = serialized.next;
	    while (next !== undefined) {
	      serializedNames += ' ' + next.name;
	      next = next.next;
	    }
	    return /*#__PURE__*/react.createElement("style", (_ref2 = {}, _ref2["data-emotion"] = cache.key + " " + serializedNames, _ref2.dangerouslySetInnerHTML = {
	      __html: rules
	    }, _ref2.nonce = cache.sheet.nonce, _ref2));
	  }
	  return null;
	};
	var Emotion = /* #__PURE__ */withEmotionCache(function (props, cache, ref) {
	  var cssProp = props.css; // so that using `css` from `emotion` and passing the result to the css prop works
	  // not passing the registered cache to serializeStyles because it would
	  // make certain babel optimisations not possible

	  if (typeof cssProp === 'string' && cache.registered[cssProp] !== undefined) {
	    cssProp = cache.registered[cssProp];
	  }
	  var WrappedComponent = props[typePropName];
	  var registeredStyles = [cssProp];
	  var className = '';
	  if (typeof props.className === 'string') {
	    className = getRegisteredStyles(cache.registered, registeredStyles, props.className);
	  } else if (props.className != null) {
	    className = props.className + " ";
	  }
	  var serialized = serializeStyles(registeredStyles, undefined, react.useContext(ThemeContext$2));
	  className += cache.key + "-" + serialized.name;
	  var newProps = {};
	  for (var _key2 in props) {
	    if (hasOwn.call(props, _key2) && _key2 !== 'css' && _key2 !== typePropName && !isDevelopment$1) {
	      newProps[_key2] = props[_key2];
	    }
	  }
	  newProps.className = className;
	  if (ref) {
	    newProps.ref = ref;
	  }
	  return /*#__PURE__*/react.createElement(react.Fragment, null, /*#__PURE__*/react.createElement(Insertion$1, {
	    cache: cache,
	    serialized: serialized,
	    isStringTag: typeof WrappedComponent === 'string'
	  }), /*#__PURE__*/react.createElement(WrappedComponent, newProps));
	});
	var Emotion$1 = Emotion;

	var _extends_1 = createCommonjsModule(function (module) {
	  function _extends() {
	    return module.exports = _extends = Object.assign ? Object.assign.bind() : function (n) {
	      for (var e = 1; e < arguments.length; e++) {
	        var t = arguments[e];
	        for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]);
	      }
	      return n;
	    }, module.exports.__esModule = true, module.exports["default"] = module.exports, _extends.apply(null, arguments);
	  }
	  module.exports = _extends, module.exports.__esModule = true, module.exports["default"] = module.exports;
	});

	var jsx = function jsx(type, props) {
	  // eslint-disable-next-line prefer-rest-params
	  var args = arguments;
	  if (props == null || !hasOwn.call(props, 'css')) {
	    return react.createElement.apply(undefined, args);
	  }
	  var argsLength = args.length;
	  var createElementArgArray = new Array(argsLength);
	  createElementArgArray[0] = Emotion$1;
	  createElementArgArray[1] = createEmotionProps(type, props);
	  for (var i = 2; i < argsLength; i++) {
	    createElementArgArray[i] = args[i];
	  }
	  return react.createElement.apply(null, createElementArgArray);
	};
	(function (_jsx) {
	  var JSX;
	  (function (_JSX) {})(JSX || (JSX = _jsx.JSX || (_jsx.JSX = {})));
	})(jsx || (jsx = {}));

	// initial render from browser, insertBefore context.sheet.tags[0] or if a style hasn't been inserted there yet, appendChild
	// initial client-side render from SSR, use place of hydrating tag

	var Global = /* #__PURE__ */withEmotionCache(function (props, cache) {
	  var styles = props.styles;
	  var serialized = serializeStyles([styles], undefined, react.useContext(ThemeContext$2));
	  if (!isBrowser$2) {
	    var _ref;
	    var serializedNames = serialized.name;
	    var serializedStyles = serialized.styles;
	    var next = serialized.next;
	    while (next !== undefined) {
	      serializedNames += ' ' + next.name;
	      serializedStyles += next.styles;
	      next = next.next;
	    }
	    var shouldCache = cache.compat === true;
	    var rules = cache.insert("", {
	      name: serializedNames,
	      styles: serializedStyles
	    }, cache.sheet, shouldCache);
	    if (shouldCache) {
	      return null;
	    }
	    return /*#__PURE__*/react.createElement("style", (_ref = {}, _ref["data-emotion"] = cache.key + "-global " + serializedNames, _ref.dangerouslySetInnerHTML = {
	      __html: rules
	    }, _ref.nonce = cache.sheet.nonce, _ref));
	  } // yes, i know these hooks are used conditionally
	  // but it is based on a constant that will never change at runtime
	  // it's effectively like having two implementations and switching them out
	  // so it's not actually breaking anything

	  var sheetRef = react.useRef();
	  useInsertionEffectWithLayoutFallback(function () {
	    var key = cache.key + "-global"; // use case of https://github.com/emotion-js/emotion/issues/2675

	    var sheet = new cache.sheet.constructor({
	      key: key,
	      nonce: cache.sheet.nonce,
	      container: cache.sheet.container,
	      speedy: cache.sheet.isSpeedy
	    });
	    var rehydrating = false;
	    var node = document.querySelector("style[data-emotion=\"" + key + " " + serialized.name + "\"]");
	    if (cache.sheet.tags.length) {
	      sheet.before = cache.sheet.tags[0];
	    }
	    if (node !== null) {
	      rehydrating = true; // clear the hash so this node won't be recognizable as rehydratable by other <Global/>s

	      node.setAttribute('data-emotion', key);
	      sheet.hydrate([node]);
	    }
	    sheetRef.current = [sheet, rehydrating];
	    return function () {
	      sheet.flush();
	    };
	  }, [cache]);
	  useInsertionEffectWithLayoutFallback(function () {
	    var sheetRefCurrent = sheetRef.current;
	    var sheet = sheetRefCurrent[0],
	      rehydrating = sheetRefCurrent[1];
	    if (rehydrating) {
	      sheetRefCurrent[1] = false;
	      return;
	    }
	    if (serialized.next !== undefined) {
	      // insert keyframes
	      insertStyles(cache, serialized.next, true);
	    }
	    if (sheet.tags.length) {
	      // if this doesn't exist then it will be null so the style element will be appended
	      var element = sheet.tags[sheet.tags.length - 1].nextElementSibling;
	      sheet.before = element;
	      sheet.flush();
	    }
	    cache.insert("", serialized, sheet, false);
	  }, [cache, serialized.name]);
	  return null;
	});
	function css() {
	  for (var _len = arguments.length, args = new Array(_len), _key = 0; _key < _len; _key++) {
	    args[_key] = arguments[_key];
	  }
	  return serializeStyles(args);
	}
	function keyframes() {
	  var insertable = css.apply(void 0, arguments);
	  var name = "animation-" + insertable.name;
	  return {
	    name: name,
	    styles: "@keyframes " + name + "{" + insertable.styles + "}",
	    anim: 1,
	    toString: function toString() {
	      return "_EMO_" + this.name + "_" + this.styles + "_EMO_";
	    }
	  };
	}

	// eslint-disable-next-line no-undef
	var reactPropsRegex = /^((children|dangerouslySetInnerHTML|key|ref|autoFocus|defaultValue|defaultChecked|innerHTML|suppressContentEditableWarning|suppressHydrationWarning|valueLink|abbr|accept|acceptCharset|accessKey|action|allow|allowUserMedia|allowPaymentRequest|allowFullScreen|allowTransparency|alt|async|autoComplete|autoPlay|capture|cellPadding|cellSpacing|challenge|charSet|checked|cite|classID|className|cols|colSpan|content|contentEditable|contextMenu|controls|controlsList|coords|crossOrigin|data|dateTime|decoding|default|defer|dir|disabled|disablePictureInPicture|disableRemotePlayback|download|draggable|encType|enterKeyHint|fetchpriority|fetchPriority|form|formAction|formEncType|formMethod|formNoValidate|formTarget|frameBorder|headers|height|hidden|high|href|hrefLang|htmlFor|httpEquiv|id|inputMode|integrity|is|keyParams|keyType|kind|label|lang|list|loading|loop|low|marginHeight|marginWidth|max|maxLength|media|mediaGroup|method|min|minLength|multiple|muted|name|nonce|noValidate|open|optimum|pattern|placeholder|playsInline|popover|popoverTarget|popoverTargetAction|poster|preload|profile|radioGroup|readOnly|referrerPolicy|rel|required|reversed|role|rows|rowSpan|sandbox|scope|scoped|scrolling|seamless|selected|shape|size|sizes|slot|span|spellCheck|src|srcDoc|srcLang|srcSet|start|step|style|summary|tabIndex|target|title|translate|type|useMap|value|width|wmode|wrap|about|datatype|inlist|prefix|property|resource|typeof|vocab|autoCapitalize|autoCorrect|autoSave|color|incremental|fallback|inert|itemProp|itemScope|itemType|itemID|itemRef|on|option|results|security|unselectable|accentHeight|accumulate|additive|alignmentBaseline|allowReorder|alphabetic|amplitude|arabicForm|ascent|attributeName|attributeType|autoReverse|azimuth|baseFrequency|baselineShift|baseProfile|bbox|begin|bias|by|calcMode|capHeight|clip|clipPathUnits|clipPath|clipRule|colorInterpolation|colorInterpolationFilters|colorProfile|colorRendering|contentScriptType|contentStyleType|cursor|cx|cy|d|decelerate|descent|diffuseConstant|direction|display|divisor|dominantBaseline|dur|dx|dy|edgeMode|elevation|enableBackground|end|exponent|externalResourcesRequired|fill|fillOpacity|fillRule|filter|filterRes|filterUnits|floodColor|floodOpacity|focusable|fontFamily|fontSize|fontSizeAdjust|fontStretch|fontStyle|fontVariant|fontWeight|format|from|fr|fx|fy|g1|g2|glyphName|glyphOrientationHorizontal|glyphOrientationVertical|glyphRef|gradientTransform|gradientUnits|hanging|horizAdvX|horizOriginX|ideographic|imageRendering|in|in2|intercept|k|k1|k2|k3|k4|kernelMatrix|kernelUnitLength|kerning|keyPoints|keySplines|keyTimes|lengthAdjust|letterSpacing|lightingColor|limitingConeAngle|local|markerEnd|markerMid|markerStart|markerHeight|markerUnits|markerWidth|mask|maskContentUnits|maskUnits|mathematical|mode|numOctaves|offset|opacity|operator|order|orient|orientation|origin|overflow|overlinePosition|overlineThickness|panose1|paintOrder|pathLength|patternContentUnits|patternTransform|patternUnits|pointerEvents|points|pointsAtX|pointsAtY|pointsAtZ|preserveAlpha|preserveAspectRatio|primitiveUnits|r|radius|refX|refY|renderingIntent|repeatCount|repeatDur|requiredExtensions|requiredFeatures|restart|result|rotate|rx|ry|scale|seed|shapeRendering|slope|spacing|specularConstant|specularExponent|speed|spreadMethod|startOffset|stdDeviation|stemh|stemv|stitchTiles|stopColor|stopOpacity|strikethroughPosition|strikethroughThickness|string|stroke|strokeDasharray|strokeDashoffset|strokeLinecap|strokeLinejoin|strokeMiterlimit|strokeOpacity|strokeWidth|surfaceScale|systemLanguage|tableValues|targetX|targetY|textAnchor|textDecoration|textRendering|textLength|to|transform|u1|u2|underlinePosition|underlineThickness|unicode|unicodeBidi|unicodeRange|unitsPerEm|vAlphabetic|vHanging|vIdeographic|vMathematical|values|vectorEffect|version|vertAdvY|vertOriginX|vertOriginY|viewBox|viewTarget|visibility|widths|wordSpacing|writingMode|x|xHeight|x1|x2|xChannelSelector|xlinkActuate|xlinkArcrole|xlinkHref|xlinkRole|xlinkShow|xlinkTitle|xlinkType|xmlBase|xmlns|xmlnsXlink|xmlLang|xmlSpace|y|y1|y2|yChannelSelector|z|zoomAndPan|for|class|autofocus)|(([Dd][Aa][Tt][Aa]|[Aa][Rr][Ii][Aa]|x)-.*))$/; // https://esbench.com/bench/5bfee68a4cd7e6009ef61d23

	var isPropValid = /* #__PURE__ */memoize$1(function (prop) {
	  return reactPropsRegex.test(prop) || prop.charCodeAt(0) === 111
	  /* o */ && prop.charCodeAt(1) === 110
	  /* n */ && prop.charCodeAt(2) < 91;
	}
	/* Z+1 */);

	var isBrowser$1 = typeof document !== 'undefined';
	var isDevelopment = false;
	var testOmitPropsOnStringTag = isPropValid;
	var testOmitPropsOnComponent = function testOmitPropsOnComponent(key) {
	  return key !== 'theme';
	};
	var getDefaultShouldForwardProp = function getDefaultShouldForwardProp(tag) {
	  return typeof tag === 'string' &&
	  // 96 is one less than the char code
	  // for "a" so this is checking that
	  // it's a lowercase character
	  tag.charCodeAt(0) > 96 ? testOmitPropsOnStringTag : testOmitPropsOnComponent;
	};
	var composeShouldForwardProps = function composeShouldForwardProps(tag, options, isReal) {
	  var shouldForwardProp;
	  if (options) {
	    var optionsShouldForwardProp = options.shouldForwardProp;
	    shouldForwardProp = tag.__emotion_forwardProp && optionsShouldForwardProp ? function (propName) {
	      return tag.__emotion_forwardProp(propName) && optionsShouldForwardProp(propName);
	    } : optionsShouldForwardProp;
	  }
	  if (typeof shouldForwardProp !== 'function' && isReal) {
	    shouldForwardProp = tag.__emotion_forwardProp;
	  }
	  return shouldForwardProp;
	};
	var Insertion = function Insertion(_ref) {
	  var cache = _ref.cache,
	    serialized = _ref.serialized,
	    isStringTag = _ref.isStringTag;
	  registerStyles(cache, serialized, isStringTag);
	  var rules = useInsertionEffectAlwaysWithSyncFallback(function () {
	    return insertStyles(cache, serialized, isStringTag);
	  });
	  if (!isBrowser$1 && rules !== undefined) {
	    var _ref2;
	    var serializedNames = serialized.name;
	    var next = serialized.next;
	    while (next !== undefined) {
	      serializedNames += ' ' + next.name;
	      next = next.next;
	    }
	    return /*#__PURE__*/react.createElement("style", (_ref2 = {}, _ref2["data-emotion"] = cache.key + " " + serializedNames, _ref2.dangerouslySetInnerHTML = {
	      __html: rules
	    }, _ref2.nonce = cache.sheet.nonce, _ref2));
	  }
	  return null;
	};
	var createStyled$2 = function createStyled(tag, options) {
	  var isReal = tag.__emotion_real === tag;
	  var baseTag = isReal && tag.__emotion_base || tag;
	  var identifierName;
	  var targetClassName;
	  if (options !== undefined) {
	    identifierName = options.label;
	    targetClassName = options.target;
	  }
	  var shouldForwardProp = composeShouldForwardProps(tag, options, isReal);
	  var defaultShouldForwardProp = shouldForwardProp || getDefaultShouldForwardProp(baseTag);
	  var shouldUseAs = !defaultShouldForwardProp('as');
	  return function () {
	    // eslint-disable-next-line prefer-rest-params
	    var args = arguments;
	    var styles = isReal && tag.__emotion_styles !== undefined ? tag.__emotion_styles.slice(0) : [];
	    if (identifierName !== undefined) {
	      styles.push("label:" + identifierName + ";");
	    }
	    if (args[0] == null || args[0].raw === undefined) {
	      // eslint-disable-next-line prefer-spread
	      styles.push.apply(styles, args);
	    } else {
	      var templateStringsArr = args[0];
	      styles.push(templateStringsArr[0]);
	      var len = args.length;
	      var i = 1;
	      for (; i < len; i++) {
	        styles.push(args[i], templateStringsArr[i]);
	      }
	    }
	    var Styled = withEmotionCache(function (props, cache, ref) {
	      var FinalTag = shouldUseAs && props.as || baseTag;
	      var className = '';
	      var classInterpolations = [];
	      var mergedProps = props;
	      if (props.theme == null) {
	        mergedProps = {};
	        for (var key in props) {
	          mergedProps[key] = props[key];
	        }
	        mergedProps.theme = react.useContext(ThemeContext$2);
	      }
	      if (typeof props.className === 'string') {
	        className = getRegisteredStyles(cache.registered, classInterpolations, props.className);
	      } else if (props.className != null) {
	        className = props.className + " ";
	      }
	      var serialized = serializeStyles(styles.concat(classInterpolations), cache.registered, mergedProps);
	      className += cache.key + "-" + serialized.name;
	      if (targetClassName !== undefined) {
	        className += " " + targetClassName;
	      }
	      var finalShouldForwardProp = shouldUseAs && shouldForwardProp === undefined ? getDefaultShouldForwardProp(FinalTag) : defaultShouldForwardProp;
	      var newProps = {};
	      for (var _key in props) {
	        if (shouldUseAs && _key === 'as') continue;
	        if (finalShouldForwardProp(_key)) {
	          newProps[_key] = props[_key];
	        }
	      }
	      newProps.className = className;
	      if (ref) {
	        newProps.ref = ref;
	      }
	      return /*#__PURE__*/react.createElement(react.Fragment, null, /*#__PURE__*/react.createElement(Insertion, {
	        cache: cache,
	        serialized: serialized,
	        isStringTag: typeof FinalTag === 'string'
	      }), /*#__PURE__*/react.createElement(FinalTag, newProps));
	    });
	    Styled.displayName = identifierName !== undefined ? identifierName : "Styled(" + (typeof baseTag === 'string' ? baseTag : baseTag.displayName || baseTag.name || 'Component') + ")";
	    Styled.defaultProps = tag.defaultProps;
	    Styled.__emotion_real = Styled;
	    Styled.__emotion_base = baseTag;
	    Styled.__emotion_styles = styles;
	    Styled.__emotion_forwardProp = shouldForwardProp;
	    Object.defineProperty(Styled, 'toString', {
	      value: function value() {
	        if (targetClassName === undefined && isDevelopment) {
	          return 'NO_COMPONENT_SELECTOR';
	        }
	        return "." + targetClassName;
	      }
	    });
	    Styled.withComponent = function (nextTag, nextOptions) {
	      var newStyled = createStyled(nextTag, _extends$1({}, options, nextOptions, {
	        shouldForwardProp: composeShouldForwardProps(Styled, nextOptions, true)
	      }));
	      return newStyled.apply(void 0, styles);
	    };
	    return Styled;
	  };
	};

	var tags = ['a', 'abbr', 'address', 'area', 'article', 'aside', 'audio', 'b', 'base', 'bdi', 'bdo', 'big', 'blockquote', 'body', 'br', 'button', 'canvas', 'caption', 'cite', 'code', 'col', 'colgroup', 'data', 'datalist', 'dd', 'del', 'details', 'dfn', 'dialog', 'div', 'dl', 'dt', 'em', 'embed', 'fieldset', 'figcaption', 'figure', 'footer', 'form', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'head', 'header', 'hgroup', 'hr', 'html', 'i', 'iframe', 'img', 'input', 'ins', 'kbd', 'keygen', 'label', 'legend', 'li', 'link', 'main', 'map', 'mark', 'marquee', 'menu', 'menuitem', 'meta', 'meter', 'nav', 'noscript', 'object', 'ol', 'optgroup', 'option', 'output', 'p', 'param', 'picture', 'pre', 'progress', 'q', 'rp', 'rt', 'ruby', 's', 'samp', 'script', 'section', 'select', 'small', 'source', 'span', 'strong', 'style', 'sub', 'summary', 'sup', 'table', 'tbody', 'td', 'textarea', 'tfoot', 'th', 'thead', 'time', 'title', 'tr', 'track', 'u', 'ul', 'var', 'video', 'wbr',
	// SVG
	'circle', 'clipPath', 'defs', 'ellipse', 'foreignObject', 'g', 'image', 'line', 'linearGradient', 'mask', 'path', 'pattern', 'polygon', 'polyline', 'radialGradient', 'rect', 'stop', 'svg', 'text', 'tspan'];

	// bind it to avoid mutating the original function
	var styled$4 = createStyled$2.bind(null);
	tags.forEach(function (tagName) {
	  styled$4[tagName] = styled$4(tagName);
	});

	function getCache(injectFirst, enableCssLayer) {
	  const emotionCache = createCache({
	    key: 'css',
	    prepend: injectFirst
	  });
	  if (enableCssLayer) {
	    const prevInsert = emotionCache.insert;
	    emotionCache.insert = function () {
	      for (var _len = arguments.length, args = new Array(_len), _key = 0; _key < _len; _key++) {
	        args[_key] = arguments[_key];
	      }
	      if (!args[1].styles.match(/^@layer\s+[^{]*$/)) {
	        // avoid nested @layer
	        args[1].styles = "@layer mui {".concat(args[1].styles, "}");
	      }
	      return prevInsert(...args);
	    };
	  }
	  return emotionCache;
	}
	const cacheMap = new Map();
	function StyledEngineProvider(props) {
	  const {
	    injectFirst,
	    enableCssLayer,
	    children
	  } = props;
	  const cache = react.useMemo(() => {
	    const cacheKey = "".concat(injectFirst, "-").concat(enableCssLayer);
	    if (typeof document === 'object' && cacheMap.has(cacheKey)) {
	      return cacheMap.get(cacheKey);
	    }
	    const fresh = getCache(injectFirst, enableCssLayer);
	    cacheMap.set(cacheKey, fresh);
	    return fresh;
	  }, [injectFirst, enableCssLayer]);
	  if (injectFirst || enableCssLayer) {
	    return /*#__PURE__*/jsxRuntime.jsx(CacheProvider, {
	      value: cache,
	      children: children
	    });
	  }
	  return children;
	}

	function isEmpty$1(obj) {
	  return obj === undefined || obj === null || Object.keys(obj).length === 0;
	}
	function GlobalStyles$1(props) {
	  const {
	    styles,
	    defaultTheme = {}
	  } = props;
	  const globalStyles = typeof styles === 'function' ? themeInput => styles(isEmpty$1(themeInput) ? defaultTheme : themeInput) : styles;
	  return /*#__PURE__*/jsxRuntime.jsx(Global, {
	    styles: globalStyles
	  });
	}

	/**
	 * @mui/styled-engine v5.18.0
	 *
	 * @license MIT
	 * This source code is licensed under the MIT license found in the
	 * LICENSE file in the root directory of this source tree.
	 */
	function styled$3(tag, options) {
	  const stylesFactory = styled$4(tag, options);
	  return stylesFactory;
	}

	// eslint-disable-next-line @typescript-eslint/naming-convention
	const internal_processStyles = (tag, processor) => {
	  // Emotion attaches all the styles as `__emotion_styles`.
	  // Ref: https://github.com/emotion-js/emotion/blob/16d971d0da229596d6bcc39d282ba9753c9ee7cf/packages/styled/src/base.js#L186
	  if (Array.isArray(tag.__emotion_styles)) {
	    tag.__emotion_styles = processor(tag.__emotion_styles);
	  }
	};

	// Emotion only accepts an array, but we want to avoid allocations
	const wrapper = [];
	// eslint-disable-next-line @typescript-eslint/naming-convention
	function internal_serializeStyles(styles) {
	  wrapper[0] = styles;
	  return serializeStyles(wrapper);
	}

	var styledEngine = /*#__PURE__*/Object.freeze({
		__proto__: null,
		'default': styled$3,
		internal_processStyles: internal_processStyles,
		internal_serializeStyles: internal_serializeStyles,
		ThemeContext: ThemeContext$2,
		keyframes: keyframes,
		css: css,
		StyledEngineProvider: StyledEngineProvider,
		GlobalStyles: GlobalStyles$1
	});

	// https://github.com/sindresorhus/is-plain-obj/blob/main/index.js
	function isPlainObject(item) {
	  if (typeof item !== 'object' || item === null) {
	    return false;
	  }
	  const prototype = Object.getPrototypeOf(item);
	  return (prototype === null || prototype === Object.prototype || Object.getPrototypeOf(prototype) === null) && !(Symbol.toStringTag in item) && !(Symbol.iterator in item);
	}
	function deepClone(source) {
	  if (/*#__PURE__*/ /*#__PURE__*/react.isValidElement(source) || !isPlainObject(source)) {
	    return source;
	  }
	  const output = {};
	  Object.keys(source).forEach(key => {
	    output[key] = deepClone(source[key]);
	  });
	  return output;
	}
	function deepmerge$1(target, source) {
	  let options = arguments.length > 2 && arguments[2] !== undefined ? arguments[2] : {
	    clone: true
	  };
	  const output = options.clone ? _extends$1({}, target) : target;
	  if (isPlainObject(target) && isPlainObject(source)) {
	    Object.keys(source).forEach(key => {
	      if (/*#__PURE__*/react.isValidElement(source[key])) {
	        output[key] = source[key];
	      } else if (isPlainObject(source[key]) &&
	      // Avoid prototype pollution
	      Object.prototype.hasOwnProperty.call(target, key) && isPlainObject(target[key])) {
	        // Since `output` is a clone of `target` and we have narrowed `target` in this block we can cast to the same type.
	        output[key] = deepmerge$1(target[key], source[key], options);
	      } else if (options.clone) {
	        output[key] = isPlainObject(source[key]) ? deepClone(source[key]) : source[key];
	      } else {
	        output[key] = source[key];
	      }
	    });
	  }
	  return output;
	}

	var deepmerge = /*#__PURE__*/Object.freeze({
		__proto__: null,
		'default': deepmerge$1,
		isPlainObject: isPlainObject
	});

	const _excluded$r = ["values", "unit", "step"];
	const sortBreakpointsValues = values => {
	  const breakpointsAsArray = Object.keys(values).map(key => ({
	    key,
	    val: values[key]
	  })) || [];
	  // Sort in ascending order
	  breakpointsAsArray.sort((breakpoint1, breakpoint2) => breakpoint1.val - breakpoint2.val);
	  return breakpointsAsArray.reduce((acc, obj) => {
	    return _extends$1({}, acc, {
	      [obj.key]: obj.val
	    });
	  }, {});
	};

	// Keep in mind that @media is inclusive by the CSS specification.
	function createBreakpoints(breakpoints) {
	  const {
	      // The breakpoint **start** at this value.
	      // For instance with the first breakpoint xs: [xs, sm).
	      values = {
	        xs: 0,
	        // phone
	        sm: 600,
	        // tablet
	        md: 900,
	        // small laptop
	        lg: 1200,
	        // desktop
	        xl: 1536 // large screen
	      },
	      unit = 'px',
	      step = 5
	    } = breakpoints,
	    other = _objectWithoutPropertiesLoose$1(breakpoints, _excluded$r);
	  const sortedValues = sortBreakpointsValues(values);
	  const keys = Object.keys(sortedValues);
	  function up(key) {
	    const value = typeof values[key] === 'number' ? values[key] : key;
	    return "@media (min-width:".concat(value).concat(unit, ")");
	  }
	  function down(key) {
	    const value = typeof values[key] === 'number' ? values[key] : key;
	    return "@media (max-width:".concat(value - step / 100).concat(unit, ")");
	  }
	  function between(start, end) {
	    const endIndex = keys.indexOf(end);
	    return "@media (min-width:".concat(typeof values[start] === 'number' ? values[start] : start).concat(unit, ") and ") + "(max-width:".concat((endIndex !== -1 && typeof values[keys[endIndex]] === 'number' ? values[keys[endIndex]] : end) - step / 100).concat(unit, ")");
	  }
	  function only(key) {
	    if (keys.indexOf(key) + 1 < keys.length) {
	      return between(key, keys[keys.indexOf(key) + 1]);
	    }
	    return up(key);
	  }
	  function not(key) {
	    // handle first and last key separately, for better readability
	    const keyIndex = keys.indexOf(key);
	    if (keyIndex === 0) {
	      return up(keys[1]);
	    }
	    if (keyIndex === keys.length - 1) {
	      return down(keys[keyIndex]);
	    }
	    return between(key, keys[keys.indexOf(key) + 1]).replace('@media', '@media not all and');
	  }
	  return _extends$1({
	    keys,
	    values: sortedValues,
	    up,
	    down,
	    between,
	    only,
	    not,
	    unit
	  }, other);
	}

	const shape = {
	  borderRadius: 4
	};
	var shape$1 = shape;

	function merge(acc, item) {
	  if (!item) {
	    return acc;
	  }
	  return deepmerge$1(acc, item, {
	    clone: false // No need to clone deep, it's way faster.
	  });
	}

	// The breakpoint **start** at this value.
	// For instance with the first breakpoint xs: [xs, sm[.
	const values$1 = {
	  xs: 0,
	  // phone
	  sm: 600,
	  // tablet
	  md: 900,
	  // small laptop
	  lg: 1200,
	  // desktop
	  xl: 1536 // large screen
	};
	const defaultBreakpoints = {
	  // Sorted ASC by size. That's important.
	  // It can't be configured as it's used statically for propTypes.
	  keys: ['xs', 'sm', 'md', 'lg', 'xl'],
	  up: key => "@media (min-width:".concat(values$1[key], "px)")
	};
	function handleBreakpoints(props, propValue, styleFromPropValue) {
	  const theme = props.theme || {};
	  if (Array.isArray(propValue)) {
	    const themeBreakpoints = theme.breakpoints || defaultBreakpoints;
	    return propValue.reduce((acc, item, index) => {
	      acc[themeBreakpoints.up(themeBreakpoints.keys[index])] = styleFromPropValue(propValue[index]);
	      return acc;
	    }, {});
	  }
	  if (typeof propValue === 'object') {
	    const themeBreakpoints = theme.breakpoints || defaultBreakpoints;
	    return Object.keys(propValue).reduce((acc, breakpoint) => {
	      // key is breakpoint
	      if (Object.keys(themeBreakpoints.values || values$1).indexOf(breakpoint) !== -1) {
	        const mediaKey = themeBreakpoints.up(breakpoint);
	        acc[mediaKey] = styleFromPropValue(propValue[breakpoint], breakpoint);
	      } else {
	        const cssKey = breakpoint;
	        acc[cssKey] = propValue[cssKey];
	      }
	      return acc;
	    }, {});
	  }
	  const output = styleFromPropValue(propValue);
	  return output;
	}
	function createEmptyBreakpointObject() {
	  let breakpointsInput = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : {};
	  var _breakpointsInput$key;
	  const breakpointsInOrder = (_breakpointsInput$key = breakpointsInput.keys) == null ? void 0 : _breakpointsInput$key.reduce((acc, key) => {
	    const breakpointStyleKey = breakpointsInput.up(key);
	    acc[breakpointStyleKey] = {};
	    return acc;
	  }, {});
	  return breakpointsInOrder || {};
	}
	function removeUnusedBreakpoints(breakpointKeys, style) {
	  return breakpointKeys.reduce((acc, key) => {
	    const breakpointOutput = acc[key];
	    const isBreakpointUnused = !breakpointOutput || Object.keys(breakpointOutput).length === 0;
	    if (isBreakpointUnused) {
	      delete acc[key];
	    }
	    return acc;
	  }, style);
	}
	function mergeBreakpointsInOrder(breakpointsInput) {
	  const emptyBreakpoints = createEmptyBreakpointObject(breakpointsInput);
	  for (var _len = arguments.length, styles = new Array(_len > 1 ? _len - 1 : 0), _key = 1; _key < _len; _key++) {
	    styles[_key - 1] = arguments[_key];
	  }
	  const mergedOutput = [emptyBreakpoints, ...styles].reduce((prev, next) => deepmerge$1(prev, next), {});
	  return removeUnusedBreakpoints(Object.keys(emptyBreakpoints), mergedOutput);
	}

	// compute base for responsive values; e.g.,
	// [1,2,3] => {xs: true, sm: true, md: true}
	// {xs: 1, sm: 2, md: 3} => {xs: true, sm: true, md: true}
	function computeBreakpointsBase(breakpointValues, themeBreakpoints) {
	  // fixed value
	  if (typeof breakpointValues !== 'object') {
	    return {};
	  }
	  const base = {};
	  const breakpointsKeys = Object.keys(themeBreakpoints);
	  if (Array.isArray(breakpointValues)) {
	    breakpointsKeys.forEach((breakpoint, i) => {
	      if (i < breakpointValues.length) {
	        base[breakpoint] = true;
	      }
	    });
	  } else {
	    breakpointsKeys.forEach(breakpoint => {
	      if (breakpointValues[breakpoint] != null) {
	        base[breakpoint] = true;
	      }
	    });
	  }
	  return base;
	}
	function resolveBreakpointValues(_ref) {
	  let {
	    values: breakpointValues,
	    breakpoints: themeBreakpoints,
	    base: customBase
	  } = _ref;
	  const base = customBase || computeBreakpointsBase(breakpointValues, themeBreakpoints);
	  const keys = Object.keys(base);
	  if (keys.length === 0) {
	    return breakpointValues;
	  }
	  let previous;
	  return keys.reduce((acc, breakpoint, i) => {
	    if (Array.isArray(breakpointValues)) {
	      acc[breakpoint] = breakpointValues[i] != null ? breakpointValues[i] : breakpointValues[previous];
	      previous = i;
	    } else if (typeof breakpointValues === 'object') {
	      acc[breakpoint] = breakpointValues[breakpoint] != null ? breakpointValues[breakpoint] : breakpointValues[previous];
	      previous = breakpoint;
	    } else {
	      acc[breakpoint] = breakpointValues;
	    }
	    return acc;
	  }, {});
	}

	// It should to be noted that this function isn't equivalent to `text-transform: capitalize`.
	//
	// A strict capitalization should uppercase the first letter of each word in the sentence.
	// We only handle the first word.
	function capitalize$1(string) {
	  if (typeof string !== 'string') {
	    throw new Error(formatMuiErrorMessage$1(7));
	  }
	  return string.charAt(0).toUpperCase() + string.slice(1);
	}

	var capitalize = /*#__PURE__*/Object.freeze({
		__proto__: null,
		'default': capitalize$1
	});

	function getPath(obj, path) {
	  let checkVars = arguments.length > 2 && arguments[2] !== undefined ? arguments[2] : true;
	  if (!path || typeof path !== 'string') {
	    return null;
	  }

	  // Check if CSS variables are used
	  if (obj && obj.vars && checkVars) {
	    const val = "vars.".concat(path).split('.').reduce((acc, item) => acc && acc[item] ? acc[item] : null, obj);
	    if (val != null) {
	      return val;
	    }
	  }
	  return path.split('.').reduce((acc, item) => {
	    if (acc && acc[item] != null) {
	      return acc[item];
	    }
	    return null;
	  }, obj);
	}
	function getStyleValue(themeMapping, transform, propValueFinal) {
	  let userValue = arguments.length > 3 && arguments[3] !== undefined ? arguments[3] : propValueFinal;
	  let value;
	  if (typeof themeMapping === 'function') {
	    value = themeMapping(propValueFinal);
	  } else if (Array.isArray(themeMapping)) {
	    value = themeMapping[propValueFinal] || userValue;
	  } else {
	    value = getPath(themeMapping, propValueFinal) || userValue;
	  }
	  if (transform) {
	    value = transform(value, userValue, themeMapping);
	  }
	  return value;
	}
	function style$2(options) {
	  const {
	    prop,
	    cssProperty = options.prop,
	    themeKey,
	    transform
	  } = options;

	  // false positive
	  // eslint-disable-next-line react/function-component-definition
	  const fn = props => {
	    if (props[prop] == null) {
	      return null;
	    }
	    const propValue = props[prop];
	    const theme = props.theme;
	    const themeMapping = getPath(theme, themeKey) || {};
	    const styleFromPropValue = propValueFinal => {
	      let value = getStyleValue(themeMapping, transform, propValueFinal);
	      if (propValueFinal === value && typeof propValueFinal === 'string') {
	        // Haven't found value
	        value = getStyleValue(themeMapping, transform, "".concat(prop).concat(propValueFinal === 'default' ? '' : capitalize$1(propValueFinal)), propValueFinal);
	      }
	      if (cssProperty === false) {
	        return value;
	      }
	      return {
	        [cssProperty]: value
	      };
	    };
	    return handleBreakpoints(props, propValue, styleFromPropValue);
	  };
	  fn.propTypes = {};
	  fn.filterProps = [prop];
	  return fn;
	}

	function memoize(fn) {
	  const cache = {};
	  return arg => {
	    if (cache[arg] === undefined) {
	      cache[arg] = fn(arg);
	    }
	    return cache[arg];
	  };
	}

	const properties = {
	  m: 'margin',
	  p: 'padding'
	};
	const directions = {
	  t: 'Top',
	  r: 'Right',
	  b: 'Bottom',
	  l: 'Left',
	  x: ['Left', 'Right'],
	  y: ['Top', 'Bottom']
	};
	const aliases = {
	  marginX: 'mx',
	  marginY: 'my',
	  paddingX: 'px',
	  paddingY: 'py'
	};

	// memoize() impact:
	// From 300,000 ops/sec
	// To 350,000 ops/sec
	const getCssProperties = memoize(prop => {
	  // It's not a shorthand notation.
	  if (prop.length > 2) {
	    if (aliases[prop]) {
	      prop = aliases[prop];
	    } else {
	      return [prop];
	    }
	  }
	  const [a, b] = prop.split('');
	  const property = properties[a];
	  const direction = directions[b] || '';
	  return Array.isArray(direction) ? direction.map(dir => property + dir) : [property + direction];
	});
	const marginKeys = ['m', 'mt', 'mr', 'mb', 'ml', 'mx', 'my', 'margin', 'marginTop', 'marginRight', 'marginBottom', 'marginLeft', 'marginX', 'marginY', 'marginInline', 'marginInlineStart', 'marginInlineEnd', 'marginBlock', 'marginBlockStart', 'marginBlockEnd'];
	const paddingKeys = ['p', 'pt', 'pr', 'pb', 'pl', 'px', 'py', 'padding', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'paddingX', 'paddingY', 'paddingInline', 'paddingInlineStart', 'paddingInlineEnd', 'paddingBlock', 'paddingBlockStart', 'paddingBlockEnd'];
	[...marginKeys, ...paddingKeys];
	function createUnaryUnit(theme, themeKey, defaultValue, propName) {
	  var _getPath;
	  const themeSpacing = (_getPath = getPath(theme, themeKey, false)) != null ? _getPath : defaultValue;
	  if (typeof themeSpacing === 'number') {
	    return abs => {
	      if (typeof abs === 'string') {
	        return abs;
	      }
	      return themeSpacing * abs;
	    };
	  }
	  if (Array.isArray(themeSpacing)) {
	    return abs => {
	      if (typeof abs === 'string') {
	        return abs;
	      }
	      return themeSpacing[abs];
	    };
	  }
	  if (typeof themeSpacing === 'function') {
	    return themeSpacing;
	  }
	  return () => undefined;
	}
	function createUnarySpacing(theme) {
	  return createUnaryUnit(theme, 'spacing', 8);
	}
	function getValue(transformer, propValue) {
	  if (typeof propValue === 'string' || propValue == null) {
	    return propValue;
	  }
	  const abs = Math.abs(propValue);
	  const transformed = transformer(abs);
	  if (propValue >= 0) {
	    return transformed;
	  }
	  if (typeof transformed === 'number') {
	    return -transformed;
	  }
	  return "-".concat(transformed);
	}
	function getStyleFromPropValue(cssProperties, transformer) {
	  return propValue => cssProperties.reduce((acc, cssProperty) => {
	    acc[cssProperty] = getValue(transformer, propValue);
	    return acc;
	  }, {});
	}
	function resolveCssProperty(props, keys, prop, transformer) {
	  // Using a hash computation over an array iteration could be faster, but with only 28 items,
	  // it's doesn't worth the bundle size.
	  if (keys.indexOf(prop) === -1) {
	    return null;
	  }
	  const cssProperties = getCssProperties(prop);
	  const styleFromPropValue = getStyleFromPropValue(cssProperties, transformer);
	  const propValue = props[prop];
	  return handleBreakpoints(props, propValue, styleFromPropValue);
	}
	function style$1(props, keys) {
	  const transformer = createUnarySpacing(props.theme);
	  return Object.keys(props).map(prop => resolveCssProperty(props, keys, prop, transformer)).reduce(merge, {});
	}
	function margin(props) {
	  return style$1(props, marginKeys);
	}
	margin.propTypes = {};
	margin.filterProps = marginKeys;
	function padding(props) {
	  return style$1(props, paddingKeys);
	}
	padding.propTypes = {};
	padding.filterProps = paddingKeys;

	// The different signatures imply different meaning for their arguments that can't be expressed structurally.
	// We express the difference with variable names.

	function createSpacing() {
	  let spacingInput = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : 8;
	  // Already transformed.
	  if (spacingInput.mui) {
	    return spacingInput;
	  }

	  // Material Design layouts are visually balanced. Most measurements align to an 8dp grid, which aligns both spacing and the overall layout.
	  // Smaller components, such as icons, can align to a 4dp grid.
	  // https://m2.material.io/design/layout/understanding-layout.html
	  const transform = createUnarySpacing({
	    spacing: spacingInput
	  });
	  const spacing = function () {
	    for (var _len = arguments.length, argsInput = new Array(_len), _key = 0; _key < _len; _key++) {
	      argsInput[_key] = arguments[_key];
	    }
	    const args = argsInput.length === 0 ? [1] : argsInput;
	    return args.map(argument => {
	      const output = transform(argument);
	      return typeof output === 'number' ? "".concat(output, "px") : output;
	    }).join(' ');
	  };
	  spacing.mui = true;
	  return spacing;
	}

	function compose() {
	  for (var _len = arguments.length, styles = new Array(_len), _key = 0; _key < _len; _key++) {
	    styles[_key] = arguments[_key];
	  }
	  const handlers = styles.reduce((acc, style) => {
	    style.filterProps.forEach(prop => {
	      acc[prop] = style;
	    });
	    return acc;
	  }, {});

	  // false positive
	  // eslint-disable-next-line react/function-component-definition
	  const fn = props => {
	    return Object.keys(props).reduce((acc, prop) => {
	      if (handlers[prop]) {
	        return merge(acc, handlers[prop](props));
	      }
	      return acc;
	    }, {});
	  };
	  fn.propTypes = {};
	  fn.filterProps = styles.reduce((acc, style) => acc.concat(style.filterProps), []);
	  return fn;
	}

	function borderTransform(value) {
	  if (typeof value !== 'number') {
	    return value;
	  }
	  return "".concat(value, "px solid");
	}
	function createBorderStyle(prop, transform) {
	  return style$2({
	    prop,
	    themeKey: 'borders',
	    transform
	  });
	}
	const border = createBorderStyle('border', borderTransform);
	const borderTop = createBorderStyle('borderTop', borderTransform);
	const borderRight = createBorderStyle('borderRight', borderTransform);
	const borderBottom = createBorderStyle('borderBottom', borderTransform);
	const borderLeft = createBorderStyle('borderLeft', borderTransform);
	const borderColor = createBorderStyle('borderColor');
	const borderTopColor = createBorderStyle('borderTopColor');
	const borderRightColor = createBorderStyle('borderRightColor');
	const borderBottomColor = createBorderStyle('borderBottomColor');
	const borderLeftColor = createBorderStyle('borderLeftColor');
	const outline = createBorderStyle('outline', borderTransform);
	const outlineColor = createBorderStyle('outlineColor');

	// false positive
	// eslint-disable-next-line react/function-component-definition
	const borderRadius = props => {
	  if (props.borderRadius !== undefined && props.borderRadius !== null) {
	    const transformer = createUnaryUnit(props.theme, 'shape.borderRadius', 4);
	    const styleFromPropValue = propValue => ({
	      borderRadius: getValue(transformer, propValue)
	    });
	    return handleBreakpoints(props, props.borderRadius, styleFromPropValue);
	  }
	  return null;
	};
	borderRadius.propTypes = {};
	borderRadius.filterProps = ['borderRadius'];
	compose(border, borderTop, borderRight, borderBottom, borderLeft, borderColor, borderTopColor, borderRightColor, borderBottomColor, borderLeftColor, borderRadius, outline, outlineColor);

	// false positive
	// eslint-disable-next-line react/function-component-definition
	const gap = props => {
	  if (props.gap !== undefined && props.gap !== null) {
	    const transformer = createUnaryUnit(props.theme, 'spacing', 8);
	    const styleFromPropValue = propValue => ({
	      gap: getValue(transformer, propValue)
	    });
	    return handleBreakpoints(props, props.gap, styleFromPropValue);
	  }
	  return null;
	};
	gap.propTypes = {};
	gap.filterProps = ['gap'];

	// false positive
	// eslint-disable-next-line react/function-component-definition
	const columnGap = props => {
	  if (props.columnGap !== undefined && props.columnGap !== null) {
	    const transformer = createUnaryUnit(props.theme, 'spacing', 8);
	    const styleFromPropValue = propValue => ({
	      columnGap: getValue(transformer, propValue)
	    });
	    return handleBreakpoints(props, props.columnGap, styleFromPropValue);
	  }
	  return null;
	};
	columnGap.propTypes = {};
	columnGap.filterProps = ['columnGap'];

	// false positive
	// eslint-disable-next-line react/function-component-definition
	const rowGap = props => {
	  if (props.rowGap !== undefined && props.rowGap !== null) {
	    const transformer = createUnaryUnit(props.theme, 'spacing', 8);
	    const styleFromPropValue = propValue => ({
	      rowGap: getValue(transformer, propValue)
	    });
	    return handleBreakpoints(props, props.rowGap, styleFromPropValue);
	  }
	  return null;
	};
	rowGap.propTypes = {};
	rowGap.filterProps = ['rowGap'];
	const gridColumn = style$2({
	  prop: 'gridColumn'
	});
	const gridRow = style$2({
	  prop: 'gridRow'
	});
	const gridAutoFlow = style$2({
	  prop: 'gridAutoFlow'
	});
	const gridAutoColumns = style$2({
	  prop: 'gridAutoColumns'
	});
	const gridAutoRows = style$2({
	  prop: 'gridAutoRows'
	});
	const gridTemplateColumns = style$2({
	  prop: 'gridTemplateColumns'
	});
	const gridTemplateRows = style$2({
	  prop: 'gridTemplateRows'
	});
	const gridTemplateAreas = style$2({
	  prop: 'gridTemplateAreas'
	});
	const gridArea = style$2({
	  prop: 'gridArea'
	});
	compose(gap, columnGap, rowGap, gridColumn, gridRow, gridAutoFlow, gridAutoColumns, gridAutoRows, gridTemplateColumns, gridTemplateRows, gridTemplateAreas, gridArea);

	function paletteTransform(value, userValue) {
	  if (userValue === 'grey') {
	    return userValue;
	  }
	  return value;
	}
	const color = style$2({
	  prop: 'color',
	  themeKey: 'palette',
	  transform: paletteTransform
	});
	const bgcolor = style$2({
	  prop: 'bgcolor',
	  cssProperty: 'backgroundColor',
	  themeKey: 'palette',
	  transform: paletteTransform
	});
	const backgroundColor = style$2({
	  prop: 'backgroundColor',
	  themeKey: 'palette',
	  transform: paletteTransform
	});
	compose(color, bgcolor, backgroundColor);

	function sizingTransform(value) {
	  return value <= 1 && value !== 0 ? "".concat(value * 100, "%") : value;
	}
	const width = style$2({
	  prop: 'width',
	  transform: sizingTransform
	});
	const maxWidth = props => {
	  if (props.maxWidth !== undefined && props.maxWidth !== null) {
	    const styleFromPropValue = propValue => {
	      var _props$theme, _props$theme2;
	      const breakpoint = ((_props$theme = props.theme) == null || (_props$theme = _props$theme.breakpoints) == null || (_props$theme = _props$theme.values) == null ? void 0 : _props$theme[propValue]) || values$1[propValue];
	      if (!breakpoint) {
	        return {
	          maxWidth: sizingTransform(propValue)
	        };
	      }
	      if (((_props$theme2 = props.theme) == null || (_props$theme2 = _props$theme2.breakpoints) == null ? void 0 : _props$theme2.unit) !== 'px') {
	        return {
	          maxWidth: "".concat(breakpoint).concat(props.theme.breakpoints.unit)
	        };
	      }
	      return {
	        maxWidth: breakpoint
	      };
	    };
	    return handleBreakpoints(props, props.maxWidth, styleFromPropValue);
	  }
	  return null;
	};
	maxWidth.filterProps = ['maxWidth'];
	const minWidth = style$2({
	  prop: 'minWidth',
	  transform: sizingTransform
	});
	const height = style$2({
	  prop: 'height',
	  transform: sizingTransform
	});
	const maxHeight = style$2({
	  prop: 'maxHeight',
	  transform: sizingTransform
	});
	const minHeight = style$2({
	  prop: 'minHeight',
	  transform: sizingTransform
	});
	style$2({
	  prop: 'size',
	  cssProperty: 'width',
	  transform: sizingTransform
	});
	style$2({
	  prop: 'size',
	  cssProperty: 'height',
	  transform: sizingTransform
	});
	const boxSizing = style$2({
	  prop: 'boxSizing'
	});
	compose(width, maxWidth, minWidth, height, maxHeight, minHeight, boxSizing);

	const defaultSxConfig = {
	  // borders
	  border: {
	    themeKey: 'borders',
	    transform: borderTransform
	  },
	  borderTop: {
	    themeKey: 'borders',
	    transform: borderTransform
	  },
	  borderRight: {
	    themeKey: 'borders',
	    transform: borderTransform
	  },
	  borderBottom: {
	    themeKey: 'borders',
	    transform: borderTransform
	  },
	  borderLeft: {
	    themeKey: 'borders',
	    transform: borderTransform
	  },
	  borderColor: {
	    themeKey: 'palette'
	  },
	  borderTopColor: {
	    themeKey: 'palette'
	  },
	  borderRightColor: {
	    themeKey: 'palette'
	  },
	  borderBottomColor: {
	    themeKey: 'palette'
	  },
	  borderLeftColor: {
	    themeKey: 'palette'
	  },
	  outline: {
	    themeKey: 'borders',
	    transform: borderTransform
	  },
	  outlineColor: {
	    themeKey: 'palette'
	  },
	  borderRadius: {
	    themeKey: 'shape.borderRadius',
	    style: borderRadius
	  },
	  // palette
	  color: {
	    themeKey: 'palette',
	    transform: paletteTransform
	  },
	  bgcolor: {
	    themeKey: 'palette',
	    cssProperty: 'backgroundColor',
	    transform: paletteTransform
	  },
	  backgroundColor: {
	    themeKey: 'palette',
	    transform: paletteTransform
	  },
	  // spacing
	  p: {
	    style: padding
	  },
	  pt: {
	    style: padding
	  },
	  pr: {
	    style: padding
	  },
	  pb: {
	    style: padding
	  },
	  pl: {
	    style: padding
	  },
	  px: {
	    style: padding
	  },
	  py: {
	    style: padding
	  },
	  padding: {
	    style: padding
	  },
	  paddingTop: {
	    style: padding
	  },
	  paddingRight: {
	    style: padding
	  },
	  paddingBottom: {
	    style: padding
	  },
	  paddingLeft: {
	    style: padding
	  },
	  paddingX: {
	    style: padding
	  },
	  paddingY: {
	    style: padding
	  },
	  paddingInline: {
	    style: padding
	  },
	  paddingInlineStart: {
	    style: padding
	  },
	  paddingInlineEnd: {
	    style: padding
	  },
	  paddingBlock: {
	    style: padding
	  },
	  paddingBlockStart: {
	    style: padding
	  },
	  paddingBlockEnd: {
	    style: padding
	  },
	  m: {
	    style: margin
	  },
	  mt: {
	    style: margin
	  },
	  mr: {
	    style: margin
	  },
	  mb: {
	    style: margin
	  },
	  ml: {
	    style: margin
	  },
	  mx: {
	    style: margin
	  },
	  my: {
	    style: margin
	  },
	  margin: {
	    style: margin
	  },
	  marginTop: {
	    style: margin
	  },
	  marginRight: {
	    style: margin
	  },
	  marginBottom: {
	    style: margin
	  },
	  marginLeft: {
	    style: margin
	  },
	  marginX: {
	    style: margin
	  },
	  marginY: {
	    style: margin
	  },
	  marginInline: {
	    style: margin
	  },
	  marginInlineStart: {
	    style: margin
	  },
	  marginInlineEnd: {
	    style: margin
	  },
	  marginBlock: {
	    style: margin
	  },
	  marginBlockStart: {
	    style: margin
	  },
	  marginBlockEnd: {
	    style: margin
	  },
	  // display
	  displayPrint: {
	    cssProperty: false,
	    transform: value => ({
	      '@media print': {
	        display: value
	      }
	    })
	  },
	  display: {},
	  overflow: {},
	  textOverflow: {},
	  visibility: {},
	  whiteSpace: {},
	  // flexbox
	  flexBasis: {},
	  flexDirection: {},
	  flexWrap: {},
	  justifyContent: {},
	  alignItems: {},
	  alignContent: {},
	  order: {},
	  flex: {},
	  flexGrow: {},
	  flexShrink: {},
	  alignSelf: {},
	  justifyItems: {},
	  justifySelf: {},
	  // grid
	  gap: {
	    style: gap
	  },
	  rowGap: {
	    style: rowGap
	  },
	  columnGap: {
	    style: columnGap
	  },
	  gridColumn: {},
	  gridRow: {},
	  gridAutoFlow: {},
	  gridAutoColumns: {},
	  gridAutoRows: {},
	  gridTemplateColumns: {},
	  gridTemplateRows: {},
	  gridTemplateAreas: {},
	  gridArea: {},
	  // positions
	  position: {},
	  zIndex: {
	    themeKey: 'zIndex'
	  },
	  top: {},
	  right: {},
	  bottom: {},
	  left: {},
	  // shadows
	  boxShadow: {
	    themeKey: 'shadows'
	  },
	  // sizing
	  width: {
	    transform: sizingTransform
	  },
	  maxWidth: {
	    style: maxWidth
	  },
	  minWidth: {
	    transform: sizingTransform
	  },
	  height: {
	    transform: sizingTransform
	  },
	  maxHeight: {
	    transform: sizingTransform
	  },
	  minHeight: {
	    transform: sizingTransform
	  },
	  boxSizing: {},
	  // typography
	  fontFamily: {
	    themeKey: 'typography'
	  },
	  fontSize: {
	    themeKey: 'typography'
	  },
	  fontStyle: {
	    themeKey: 'typography'
	  },
	  fontWeight: {
	    themeKey: 'typography'
	  },
	  letterSpacing: {},
	  textTransform: {},
	  lineHeight: {},
	  textAlign: {},
	  typography: {
	    cssProperty: false,
	    themeKey: 'typography'
	  }
	};
	var defaultSxConfig$1 = defaultSxConfig;

	function objectsHaveSameKeys() {
	  for (var _len = arguments.length, objects = new Array(_len), _key = 0; _key < _len; _key++) {
	    objects[_key] = arguments[_key];
	  }
	  const allKeys = objects.reduce((keys, object) => keys.concat(Object.keys(object)), []);
	  const union = new Set(allKeys);
	  return objects.every(object => union.size === Object.keys(object).length);
	}
	function callIfFn(maybeFn, arg) {
	  return typeof maybeFn === 'function' ? maybeFn(arg) : maybeFn;
	}

	// eslint-disable-next-line @typescript-eslint/naming-convention
	function unstable_createStyleFunctionSx() {
	  function getThemeValue(prop, val, theme, config) {
	    const props = {
	      [prop]: val,
	      theme
	    };
	    const options = config[prop];
	    if (!options) {
	      return {
	        [prop]: val
	      };
	    }
	    const {
	      cssProperty = prop,
	      themeKey,
	      transform,
	      style
	    } = options;
	    if (val == null) {
	      return null;
	    }

	    // TODO v6: remove, see https://github.com/mui/material-ui/pull/38123
	    if (themeKey === 'typography' && val === 'inherit') {
	      return {
	        [prop]: val
	      };
	    }
	    const themeMapping = getPath(theme, themeKey) || {};
	    if (style) {
	      return style(props);
	    }
	    const styleFromPropValue = propValueFinal => {
	      let value = getStyleValue(themeMapping, transform, propValueFinal);
	      if (propValueFinal === value && typeof propValueFinal === 'string') {
	        // Haven't found value
	        value = getStyleValue(themeMapping, transform, "".concat(prop).concat(propValueFinal === 'default' ? '' : capitalize$1(propValueFinal)), propValueFinal);
	      }
	      if (cssProperty === false) {
	        return value;
	      }
	      return {
	        [cssProperty]: value
	      };
	    };
	    return handleBreakpoints(props, val, styleFromPropValue);
	  }
	  function styleFunctionSx(props) {
	    var _theme$unstable_sxCon;
	    const {
	      sx,
	      theme = {},
	      nested
	    } = props || {};
	    if (!sx) {
	      return null; // Emotion & styled-components will neglect null
	    }
	    const config = (_theme$unstable_sxCon = theme.unstable_sxConfig) != null ? _theme$unstable_sxCon : defaultSxConfig$1;

	    /*
	     * Receive `sxInput` as object or callback
	     * and then recursively check keys & values to create media query object styles.
	     * (the result will be used in `styled`)
	     */
	    function traverse(sxInput) {
	      let sxObject = sxInput;
	      if (typeof sxInput === 'function') {
	        sxObject = sxInput(theme);
	      } else if (typeof sxInput !== 'object') {
	        // value
	        return sxInput;
	      }
	      if (!sxObject) {
	        return null;
	      }
	      const emptyBreakpoints = createEmptyBreakpointObject(theme.breakpoints);
	      const breakpointsKeys = Object.keys(emptyBreakpoints);
	      let css = emptyBreakpoints;
	      Object.keys(sxObject).forEach(styleKey => {
	        const value = callIfFn(sxObject[styleKey], theme);
	        if (value !== null && value !== undefined) {
	          if (typeof value === 'object') {
	            if (config[styleKey]) {
	              css = merge(css, getThemeValue(styleKey, value, theme, config));
	            } else {
	              const breakpointsValues = handleBreakpoints({
	                theme
	              }, value, x => ({
	                [styleKey]: x
	              }));
	              if (objectsHaveSameKeys(breakpointsValues, value)) {
	                css[styleKey] = styleFunctionSx({
	                  sx: value,
	                  theme,
	                  nested: true
	                });
	              } else {
	                css = merge(css, breakpointsValues);
	              }
	            }
	          } else {
	            css = merge(css, getThemeValue(styleKey, value, theme, config));
	          }
	        }
	      });
	      if (!nested && theme.modularCssLayers) {
	        return {
	          '@layer sx': removeUnusedBreakpoints(breakpointsKeys, css)
	        };
	      }
	      return removeUnusedBreakpoints(breakpointsKeys, css);
	    }
	    return Array.isArray(sx) ? sx.map(traverse) : traverse(sx);
	  }
	  return styleFunctionSx;
	}
	const styleFunctionSx$1 = unstable_createStyleFunctionSx();
	styleFunctionSx$1.filterProps = ['sx'];
	var styleFunctionSx$2 = styleFunctionSx$1;

	/**
	 * A universal utility to style components with multiple color modes. Always use it from the theme object.
	 * It works with:
	 *  - [Basic theme](https://mui.com/material-ui/customization/dark-mode/)
	 *  - [CSS theme variables](https://mui.com/material-ui/experimental-api/css-theme-variables/overview/)
	 *  - Zero-runtime engine
	 *
	 * Tips: Use an array over object spread and place `theme.applyStyles()` last.
	 *
	 * ✅ [{ background: '#e5e5e5' }, theme.applyStyles('dark', { background: '#1c1c1c' })]
	 *
	 * 🚫 { background: '#e5e5e5', ...theme.applyStyles('dark', { background: '#1c1c1c' })}
	 *
	 * @example
	 * 1. using with `styled`:
	 * ```jsx
	 *   const Component = styled('div')(({ theme }) => [
	 *     { background: '#e5e5e5' },
	 *     theme.applyStyles('dark', {
	 *       background: '#1c1c1c',
	 *       color: '#fff',
	 *     }),
	 *   ]);
	 * ```
	 *
	 * @example
	 * 2. using with `sx` prop:
	 * ```jsx
	 *   <Box sx={theme => [
	 *     { background: '#e5e5e5' },
	 *     theme.applyStyles('dark', {
	 *        background: '#1c1c1c',
	 *        color: '#fff',
	 *      }),
	 *     ]}
	 *   />
	 * ```
	 *
	 * @example
	 * 3. theming a component:
	 * ```jsx
	 *   extendTheme({
	 *     components: {
	 *       MuiButton: {
	 *         styleOverrides: {
	 *           root: ({ theme }) => [
	 *             { background: '#e5e5e5' },
	 *             theme.applyStyles('dark', {
	 *               background: '#1c1c1c',
	 *               color: '#fff',
	 *             }),
	 *           ],
	 *         },
	 *       }
	 *     }
	 *   })
	 *```
	 */
	function applyStyles(key, styles) {
	  // @ts-expect-error this is 'any' type
	  const theme = this;
	  if (theme.vars && typeof theme.getColorSchemeSelector === 'function') {
	    // If CssVarsProvider is used as a provider,
	    // returns '* :where([data-mui-color-scheme="light|dark"]) &'
	    const selector = theme.getColorSchemeSelector(key).replace(/(\[[^\]]+\])/, '*:where($1)');
	    return {
	      [selector]: styles
	    };
	  }
	  if (theme.palette.mode === key) {
	    return styles;
	  }
	  return {};
	}

	const _excluded$q = ["breakpoints", "palette", "spacing", "shape"];
	function createTheme$2() {
	  let options = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : {};
	  const {
	      breakpoints: breakpointsInput = {},
	      palette: paletteInput = {},
	      spacing: spacingInput,
	      shape: shapeInput = {}
	    } = options,
	    other = _objectWithoutPropertiesLoose$1(options, _excluded$q);
	  const breakpoints = createBreakpoints(breakpointsInput);
	  const spacing = createSpacing(spacingInput);
	  let muiTheme = deepmerge$1({
	    breakpoints,
	    direction: 'ltr',
	    components: {},
	    // Inject component definitions.
	    palette: _extends$1({
	      mode: 'light'
	    }, paletteInput),
	    spacing,
	    shape: _extends$1({}, shape$1, shapeInput)
	  }, other);
	  muiTheme.applyStyles = applyStyles;
	  for (var _len = arguments.length, args = new Array(_len > 1 ? _len - 1 : 0), _key = 1; _key < _len; _key++) {
	    args[_key - 1] = arguments[_key];
	  }
	  muiTheme = args.reduce((acc, argument) => deepmerge$1(acc, argument), muiTheme);
	  muiTheme.unstable_sxConfig = _extends$1({}, defaultSxConfig$1, other == null ? void 0 : other.unstable_sxConfig);
	  muiTheme.unstable_sx = function sx(props) {
	    return styleFunctionSx$2({
	      sx: props,
	      theme: this
	    });
	  };
	  return muiTheme;
	}

	var createTheme$1 = /*#__PURE__*/Object.freeze({
		__proto__: null,
		'default': createTheme$2,
		private_createBreakpoints: createBreakpoints,
		unstable_applyStyles: applyStyles
	});

	function isObjectEmpty(obj) {
	  return Object.keys(obj).length === 0;
	}
	function useTheme$3() {
	  let defaultTheme = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : null;
	  const contextTheme = react.useContext(ThemeContext$2);
	  return !contextTheme || isObjectEmpty(contextTheme) ? defaultTheme : contextTheme;
	}

	const systemDefaultTheme$1 = createTheme$2();
	function useTheme$2() {
	  let defaultTheme = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : systemDefaultTheme$1;
	  return useTheme$3(defaultTheme);
	}

	function wrapGlobalLayer(styles) {
	  const serialized = internal_serializeStyles(styles);
	  if (styles !== serialized && serialized.styles) {
	    if (!serialized.styles.match(/^@layer\s+[^{]*$/)) {
	      // If the styles are not already wrapped in a layer, wrap them in a global layer.
	      serialized.styles = "@layer global{".concat(serialized.styles, "}");
	    }
	    return serialized;
	  }
	  return styles;
	}
	function GlobalStyles(_ref) {
	  let {
	    styles,
	    themeId,
	    defaultTheme = {}
	  } = _ref;
	  const upperTheme = useTheme$2(defaultTheme);
	  const resolvedTheme = themeId ? upperTheme[themeId] || upperTheme : upperTheme;
	  let globalStyles = typeof styles === 'function' ? styles(resolvedTheme) : styles;
	  if (resolvedTheme.modularCssLayers) {
	    if (Array.isArray(globalStyles)) {
	      globalStyles = globalStyles.map(styleArg => {
	        if (typeof styleArg === 'function') {
	          return wrapGlobalLayer(styleArg(resolvedTheme));
	        }
	        return wrapGlobalLayer(styleArg);
	      });
	    } else {
	      globalStyles = wrapGlobalLayer(globalStyles);
	    }
	  }
	  return /*#__PURE__*/jsxRuntime.jsx(GlobalStyles$1, {
	    styles: globalStyles
	  });
	}

	const _excluded$p = ["sx"];
	const splitProps = props => {
	  var _props$theme$unstable, _props$theme;
	  const result = {
	    systemProps: {},
	    otherProps: {}
	  };
	  const config = (_props$theme$unstable = props == null || (_props$theme = props.theme) == null ? void 0 : _props$theme.unstable_sxConfig) != null ? _props$theme$unstable : defaultSxConfig$1;
	  Object.keys(props).forEach(prop => {
	    if (config[prop]) {
	      result.systemProps[prop] = props[prop];
	    } else {
	      result.otherProps[prop] = props[prop];
	    }
	  });
	  return result;
	};
	function extendSxProp(props) {
	  const {
	      sx: inSx
	    } = props,
	    other = _objectWithoutPropertiesLoose$1(props, _excluded$p);
	  const {
	    systemProps,
	    otherProps
	  } = splitProps(other);
	  let finalSx;
	  if (Array.isArray(inSx)) {
	    finalSx = [systemProps, ...inSx];
	  } else if (typeof inSx === 'function') {
	    finalSx = function () {
	      const result = inSx(...arguments);
	      if (!isPlainObject(result)) {
	        return systemProps;
	      }
	      return _extends$1({}, systemProps, result);
	    };
	  } else {
	    finalSx = _extends$1({}, systemProps, inSx);
	  }
	  return _extends$1({}, otherProps, {
	    sx: finalSx
	  });
	}

	var styleFunctionSx = /*#__PURE__*/Object.freeze({
		__proto__: null,
		'default': styleFunctionSx$2,
		unstable_createStyleFunctionSx: unstable_createStyleFunctionSx,
		extendSxProp: extendSxProp,
		unstable_defaultSxConfig: defaultSxConfig$1
	});

	const defaultGenerator = componentName => componentName;
	const createClassNameGenerator = () => {
	  let generate = defaultGenerator;
	  return {
	    configure(generator) {
	      generate = generator;
	    },
	    generate(componentName) {
	      return generate(componentName);
	    },
	    reset() {
	      generate = defaultGenerator;
	    }
	  };
	};
	const ClassNameGenerator = createClassNameGenerator();
	var ClassNameGenerator$1 = ClassNameGenerator;

	function r(e) {
	  var t,
	    f,
	    n = "";
	  if ("string" == typeof e || "number" == typeof e) n += e;else if ("object" == typeof e) if (Array.isArray(e)) {
	    var o = e.length;
	    for (t = 0; t < o; t++) e[t] && (f = r(e[t])) && (n && (n += " "), n += f);
	  } else for (f in e) e[f] && (n && (n += " "), n += f);
	  return n;
	}
	function clsx() {
	  for (var e, t, f = 0, n = "", o = arguments.length; f < o; f++) (e = arguments[f]) && (t = r(e)) && (n && (n += " "), n += t);
	  return n;
	}

	const _excluded$o = ["className", "component"];
	function createBox() {
	  let options = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : {};
	  const {
	    themeId,
	    defaultTheme,
	    defaultClassName = 'MuiBox-root',
	    generateClassName
	  } = options;
	  const BoxRoot = styled$3('div', {
	    shouldForwardProp: prop => prop !== 'theme' && prop !== 'sx' && prop !== 'as'
	  })(styleFunctionSx$2);
	  const Box = /*#__PURE__*/react.forwardRef(function Box(inProps, ref) {
	    const theme = useTheme$2(defaultTheme);
	    const _extendSxProp = extendSxProp(inProps),
	      {
	        className,
	        component = 'div'
	      } = _extendSxProp,
	      other = _objectWithoutPropertiesLoose$1(_extendSxProp, _excluded$o);
	    return /*#__PURE__*/jsxRuntime.jsx(BoxRoot, _extends$1({
	      as: component,
	      ref: ref,
	      className: clsx(className, generateClassName ? generateClassName(defaultClassName) : defaultClassName),
	      theme: themeId ? theme[themeId] || theme : theme
	    }, other));
	  });
	  return Box;
	}

	const globalStateClasses = {
	  active: 'active',
	  checked: 'checked',
	  completed: 'completed',
	  disabled: 'disabled',
	  error: 'error',
	  expanded: 'expanded',
	  focused: 'focused',
	  focusVisible: 'focusVisible',
	  open: 'open',
	  readOnly: 'readOnly',
	  required: 'required',
	  selected: 'selected'
	};
	function generateUtilityClass(componentName, slot) {
	  let globalStatePrefix = arguments.length > 2 && arguments[2] !== undefined ? arguments[2] : 'Mui';
	  const globalStateClass = globalStateClasses[slot];
	  return globalStateClass ? "".concat(globalStatePrefix, "-").concat(globalStateClass) : "".concat(ClassNameGenerator$1.generate(componentName), "-").concat(slot);
	}

	function generateUtilityClasses(componentName, slots) {
	  let globalStatePrefix = arguments.length > 2 && arguments[2] !== undefined ? arguments[2] : 'Mui';
	  const result = {};
	  slots.forEach(slot => {
	    result[slot] = generateUtilityClass(componentName, slot, globalStatePrefix);
	  });
	  return result;
	}

	/**
	 * @license React
	 * react-is.production.js
	 *
	 * Copyright (c) Meta Platforms, Inc. and affiliates.
	 *
	 * This source code is licensed under the MIT license found in the
	 * LICENSE file in the root directory of this source tree.
	 */

	var REACT_ELEMENT_TYPE = Symbol.for("react.transitional.element"),
	  REACT_PORTAL_TYPE = Symbol.for("react.portal"),
	  REACT_FRAGMENT_TYPE = Symbol.for("react.fragment"),
	  REACT_STRICT_MODE_TYPE = Symbol.for("react.strict_mode"),
	  REACT_PROFILER_TYPE = Symbol.for("react.profiler"),
	  REACT_CONSUMER_TYPE = Symbol.for("react.consumer"),
	  REACT_CONTEXT_TYPE = Symbol.for("react.context"),
	  REACT_FORWARD_REF_TYPE = Symbol.for("react.forward_ref"),
	  REACT_SUSPENSE_TYPE = Symbol.for("react.suspense"),
	  REACT_SUSPENSE_LIST_TYPE = Symbol.for("react.suspense_list"),
	  REACT_MEMO_TYPE = Symbol.for("react.memo"),
	  REACT_LAZY_TYPE = Symbol.for("react.lazy"),
	  REACT_VIEW_TRANSITION_TYPE = Symbol.for("react.view_transition"),
	  REACT_CLIENT_REFERENCE = Symbol.for("react.client.reference");
	function typeOf(object) {
	  if ("object" === typeof object && null !== object) {
	    var $$typeof = object.$$typeof;
	    switch ($$typeof) {
	      case REACT_ELEMENT_TYPE:
	        switch (object = object.type, object) {
	          case REACT_FRAGMENT_TYPE:
	          case REACT_PROFILER_TYPE:
	          case REACT_STRICT_MODE_TYPE:
	          case REACT_SUSPENSE_TYPE:
	          case REACT_SUSPENSE_LIST_TYPE:
	          case REACT_VIEW_TRANSITION_TYPE:
	            return object;
	          default:
	            switch (object = object && object.$$typeof, object) {
	              case REACT_CONTEXT_TYPE:
	              case REACT_FORWARD_REF_TYPE:
	              case REACT_LAZY_TYPE:
	              case REACT_MEMO_TYPE:
	                return object;
	              case REACT_CONSUMER_TYPE:
	                return object;
	              default:
	                return $$typeof;
	            }
	        }
	      case REACT_PORTAL_TYPE:
	        return $$typeof;
	    }
	  }
	}
	var ContextConsumer = REACT_CONSUMER_TYPE;
	var ContextProvider = REACT_CONTEXT_TYPE;
	var Element = REACT_ELEMENT_TYPE;
	var ForwardRef = REACT_FORWARD_REF_TYPE;
	var Fragment = REACT_FRAGMENT_TYPE;
	var Lazy = REACT_LAZY_TYPE;
	var Memo = REACT_MEMO_TYPE;
	var Portal = REACT_PORTAL_TYPE;
	var Profiler = REACT_PROFILER_TYPE;
	var StrictMode = REACT_STRICT_MODE_TYPE;
	var Suspense = REACT_SUSPENSE_TYPE;
	var SuspenseList = REACT_SUSPENSE_LIST_TYPE;
	var isContextConsumer = function (object) {
	  return typeOf(object) === REACT_CONSUMER_TYPE;
	};
	var isContextProvider = function (object) {
	  return typeOf(object) === REACT_CONTEXT_TYPE;
	};
	var isElement = function (object) {
	  return "object" === typeof object && null !== object && object.$$typeof === REACT_ELEMENT_TYPE;
	};
	var isForwardRef = function (object) {
	  return typeOf(object) === REACT_FORWARD_REF_TYPE;
	};
	var isFragment = function (object) {
	  return typeOf(object) === REACT_FRAGMENT_TYPE;
	};
	var isLazy = function (object) {
	  return typeOf(object) === REACT_LAZY_TYPE;
	};
	var isMemo = function (object) {
	  return typeOf(object) === REACT_MEMO_TYPE;
	};
	var isPortal = function (object) {
	  return typeOf(object) === REACT_PORTAL_TYPE;
	};
	var isProfiler = function (object) {
	  return typeOf(object) === REACT_PROFILER_TYPE;
	};
	var isStrictMode = function (object) {
	  return typeOf(object) === REACT_STRICT_MODE_TYPE;
	};
	var isSuspense = function (object) {
	  return typeOf(object) === REACT_SUSPENSE_TYPE;
	};
	var isSuspenseList = function (object) {
	  return typeOf(object) === REACT_SUSPENSE_LIST_TYPE;
	};
	var isValidElementType = function (type) {
	  return "string" === typeof type || "function" === typeof type || type === REACT_FRAGMENT_TYPE || type === REACT_PROFILER_TYPE || type === REACT_STRICT_MODE_TYPE || type === REACT_SUSPENSE_TYPE || type === REACT_SUSPENSE_LIST_TYPE || "object" === typeof type && null !== type && (type.$$typeof === REACT_LAZY_TYPE || type.$$typeof === REACT_MEMO_TYPE || type.$$typeof === REACT_CONTEXT_TYPE || type.$$typeof === REACT_CONSUMER_TYPE || type.$$typeof === REACT_FORWARD_REF_TYPE || type.$$typeof === REACT_CLIENT_REFERENCE || void 0 !== type.getModuleId) ? !0 : !1;
	};
	var typeOf_1 = typeOf;
	var reactIs_production = {
	  ContextConsumer: ContextConsumer,
	  ContextProvider: ContextProvider,
	  Element: Element,
	  ForwardRef: ForwardRef,
	  Fragment: Fragment,
	  Lazy: Lazy,
	  Memo: Memo,
	  Portal: Portal,
	  Profiler: Profiler,
	  StrictMode: StrictMode,
	  Suspense: Suspense,
	  SuspenseList: SuspenseList,
	  isContextConsumer: isContextConsumer,
	  isContextProvider: isContextProvider,
	  isElement: isElement,
	  isForwardRef: isForwardRef,
	  isFragment: isFragment,
	  isLazy: isLazy,
	  isMemo: isMemo,
	  isPortal: isPortal,
	  isProfiler: isProfiler,
	  isStrictMode: isStrictMode,
	  isSuspense: isSuspense,
	  isSuspenseList: isSuspenseList,
	  isValidElementType: isValidElementType,
	  typeOf: typeOf_1
	};

	var require$$0$2 = reactIs_production;

	var reactIs = createCommonjsModule(function (module) {

	  {
	    module.exports = require$$0$2;
	  }
	});

	// Simplified polyfill for IE11 support
	// https://github.com/JamesMGreene/Function.name/blob/58b314d4a983110c3682f1228f845d39ccca1817/Function.name.js#L3
	const fnNameMatchRegex = /^\s*function(?:\s|\s*\/\*.*\*\/\s*)+([^(\s/]*)\s*/;
	function getFunctionName(fn) {
	  const match = "".concat(fn).match(fnNameMatchRegex);
	  const name = match && match[1];
	  return name || '';
	}
	function getFunctionComponentName(Component) {
	  let fallback = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : '';
	  return Component.displayName || Component.name || getFunctionName(Component) || fallback;
	}
	function getWrappedName(outerType, innerType, wrapperName) {
	  const functionName = getFunctionComponentName(innerType);
	  return outerType.displayName || (functionName !== '' ? "".concat(wrapperName, "(").concat(functionName, ")") : wrapperName);
	}

	/**
	 * cherry-pick from
	 * https://github.com/facebook/react/blob/769b1f270e1251d9dbdce0fcbd9e92e502d059b8/packages/shared/getComponentName.js
	 * originally forked from recompose/getDisplayName with added IE11 support
	 */
	function getDisplayName$1(Component) {
	  if (Component == null) {
	    return undefined;
	  }
	  if (typeof Component === 'string') {
	    return Component;
	  }
	  if (typeof Component === 'function') {
	    return getFunctionComponentName(Component, 'Component');
	  }

	  // TypeScript can't have components as objects but they exist in the form of `memo` or `Suspense`
	  if (typeof Component === 'object') {
	    switch (Component.$$typeof) {
	      case reactIs.ForwardRef:
	        return getWrappedName(Component, Component.render, 'ForwardRef');
	      case reactIs.Memo:
	        return getWrappedName(Component, Component.type, 'memo');
	      default:
	        return undefined;
	    }
	  }
	  return undefined;
	}

	var getDisplayName = /*#__PURE__*/Object.freeze({
		__proto__: null,
		'default': getDisplayName$1,
		getFunctionName: getFunctionName
	});

	const _excluded$n = ["ownerState"],
	  _excluded2 = ["variants"],
	  _excluded3 = ["name", "slot", "skipVariantsResolver", "skipSx", "overridesResolver"];
	function isEmpty(obj) {
	  return Object.keys(obj).length === 0;
	}

	// https://github.com/emotion-js/emotion/blob/26ded6109fcd8ca9875cc2ce4564fee678a3f3c5/packages/styled/src/utils.js#L40
	function isStringTag(tag) {
	  return typeof tag === 'string' &&
	  // 96 is one less than the char code
	  // for "a" so this is checking that
	  // it's a lowercase character
	  tag.charCodeAt(0) > 96;
	}

	// Update /system/styled/#api in case if this changes
	function shouldForwardProp(prop) {
	  return prop !== 'ownerState' && prop !== 'theme' && prop !== 'sx' && prop !== 'as';
	}
	function shallowLayer(serialized, layerName) {
	  if (layerName && serialized && typeof serialized === 'object' && serialized.styles && !serialized.styles.startsWith('@layer') // only add the layer if it is not already there.
	  ) {
	    serialized.styles = "@layer ".concat(layerName, "{").concat(String(serialized.styles), "}");
	  }
	  return serialized;
	}
	const systemDefaultTheme = createTheme$2();
	const lowercaseFirstLetter = string => {
	  if (!string) {
	    return string;
	  }
	  return string.charAt(0).toLowerCase() + string.slice(1);
	};
	function resolveTheme(_ref2) {
	  let {
	    defaultTheme,
	    theme,
	    themeId
	  } = _ref2;
	  return isEmpty(theme) ? defaultTheme : theme[themeId] || theme;
	}
	function defaultOverridesResolver(slot) {
	  if (!slot) {
	    return null;
	  }
	  return (props, styles) => styles[slot];
	}
	function processStyleArg(callableStyle, _ref, layerName) {
	  let {
	      ownerState
	    } = _ref,
	    props = _objectWithoutPropertiesLoose$1(_ref, _excluded$n);
	  const resolvedStylesArg = typeof callableStyle === 'function' ? callableStyle(_extends$1({
	    ownerState
	  }, props)) : callableStyle;
	  if (Array.isArray(resolvedStylesArg)) {
	    return resolvedStylesArg.flatMap(resolvedStyle => processStyleArg(resolvedStyle, _extends$1({
	      ownerState
	    }, props), layerName));
	  }
	  if (!!resolvedStylesArg && typeof resolvedStylesArg === 'object' && Array.isArray(resolvedStylesArg.variants)) {
	    const {
	        variants = []
	      } = resolvedStylesArg,
	      otherStyles = _objectWithoutPropertiesLoose$1(resolvedStylesArg, _excluded2);
	    let result = otherStyles;
	    variants.forEach(variant => {
	      let isMatch = true;
	      if (typeof variant.props === 'function') {
	        isMatch = variant.props(_extends$1({
	          ownerState
	        }, props, ownerState));
	      } else {
	        Object.keys(variant.props).forEach(key => {
	          if ((ownerState == null ? void 0 : ownerState[key]) !== variant.props[key] && props[key] !== variant.props[key]) {
	            isMatch = false;
	          }
	        });
	      }
	      if (isMatch) {
	        if (!Array.isArray(result)) {
	          result = [result];
	        }
	        const variantStyle = typeof variant.style === 'function' ? variant.style(_extends$1({
	          ownerState
	        }, props, ownerState)) : variant.style;
	        result.push(layerName ? shallowLayer(internal_serializeStyles(variantStyle), layerName) : variantStyle);
	      }
	    });
	    return result;
	  }
	  return layerName ? shallowLayer(internal_serializeStyles(resolvedStylesArg), layerName) : resolvedStylesArg;
	}
	function createStyled$1() {
	  let input = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : {};
	  const {
	    themeId,
	    defaultTheme = systemDefaultTheme,
	    rootShouldForwardProp = shouldForwardProp,
	    slotShouldForwardProp = shouldForwardProp
	  } = input;
	  const systemSx = props => {
	    return styleFunctionSx$2(_extends$1({}, props, {
	      theme: resolveTheme(_extends$1({}, props, {
	        defaultTheme,
	        themeId
	      }))
	    }));
	  };
	  systemSx.__mui_systemSx = true;
	  return function (tag) {
	    let inputOptions = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : {};
	    // Filter out the `sx` style function from the previous styled component to prevent unnecessary styles generated by the composite components.
	    internal_processStyles(tag, styles => styles.filter(style => !(style != null && style.__mui_systemSx)));
	    const {
	        name: componentName,
	        slot: componentSlot,
	        skipVariantsResolver: inputSkipVariantsResolver,
	        skipSx: inputSkipSx,
	        // TODO v6: remove `lowercaseFirstLetter()` in the next major release
	        // For more details: https://github.com/mui/material-ui/pull/37908
	        overridesResolver = defaultOverridesResolver(lowercaseFirstLetter(componentSlot))
	      } = inputOptions,
	      options = _objectWithoutPropertiesLoose$1(inputOptions, _excluded3);
	    const layerName = componentName && componentName.startsWith('Mui') || !!componentSlot ? 'components' : 'custom';

	    // if skipVariantsResolver option is defined, take the value, otherwise, true for root and false for other slots.
	    const skipVariantsResolver = inputSkipVariantsResolver !== undefined ? inputSkipVariantsResolver :
	    // TODO v6: remove `Root` in the next major release
	    // For more details: https://github.com/mui/material-ui/pull/37908
	    componentSlot && componentSlot !== 'Root' && componentSlot !== 'root' || false;
	    const skipSx = inputSkipSx || false;
	    let label;
	    let shouldForwardPropOption = shouldForwardProp;

	    // TODO v6: remove `Root` in the next major release
	    // For more details: https://github.com/mui/material-ui/pull/37908
	    if (componentSlot === 'Root' || componentSlot === 'root') {
	      shouldForwardPropOption = rootShouldForwardProp;
	    } else if (componentSlot) {
	      // any other slot specified
	      shouldForwardPropOption = slotShouldForwardProp;
	    } else if (isStringTag(tag)) {
	      // for string (html) tag, preserve the behavior in emotion & styled-components.
	      shouldForwardPropOption = undefined;
	    }
	    const defaultStyledResolver = styled$3(tag, _extends$1({
	      shouldForwardProp: shouldForwardPropOption,
	      label
	    }, options));
	    const transformStyleArg = stylesArg => {
	      // On the server Emotion doesn't use React.forwardRef for creating components, so the created
	      // component stays as a function. This condition makes sure that we do not interpolate functions
	      // which are basically components used as a selectors.
	      if (typeof stylesArg === 'function' && stylesArg.__emotion_real !== stylesArg || isPlainObject(stylesArg)) {
	        return props => {
	          const theme = resolveTheme({
	            theme: props.theme,
	            defaultTheme,
	            themeId
	          });
	          return processStyleArg(stylesArg, _extends$1({}, props, {
	            theme
	          }), theme.modularCssLayers ? layerName : undefined);
	        };
	      }
	      return stylesArg;
	    };
	    const muiStyledResolver = function (styleArg) {
	      let transformedStyleArg = transformStyleArg(styleArg);
	      for (var _len = arguments.length, expressions = new Array(_len > 1 ? _len - 1 : 0), _key = 1; _key < _len; _key++) {
	        expressions[_key - 1] = arguments[_key];
	      }
	      const expressionsWithDefaultTheme = expressions ? expressions.map(transformStyleArg) : [];
	      if (componentName && overridesResolver) {
	        expressionsWithDefaultTheme.push(props => {
	          const theme = resolveTheme(_extends$1({}, props, {
	            defaultTheme,
	            themeId
	          }));
	          if (!theme.components || !theme.components[componentName] || !theme.components[componentName].styleOverrides) {
	            return null;
	          }
	          const styleOverrides = theme.components[componentName].styleOverrides;
	          const resolvedStyleOverrides = {};
	          // TODO: v7 remove iteration and use `resolveStyleArg(styleOverrides[slot])` directly
	          Object.entries(styleOverrides).forEach(_ref3 => {
	            let [slotKey, slotStyle] = _ref3;
	            resolvedStyleOverrides[slotKey] = processStyleArg(slotStyle, _extends$1({}, props, {
	              theme
	            }), theme.modularCssLayers ? 'theme' : undefined);
	          });
	          return overridesResolver(props, resolvedStyleOverrides);
	        });
	      }
	      if (componentName && !skipVariantsResolver) {
	        expressionsWithDefaultTheme.push(props => {
	          var _theme$components;
	          const theme = resolveTheme(_extends$1({}, props, {
	            defaultTheme,
	            themeId
	          }));
	          const themeVariants = theme == null || (_theme$components = theme.components) == null || (_theme$components = _theme$components[componentName]) == null ? void 0 : _theme$components.variants;
	          return processStyleArg({
	            variants: themeVariants
	          }, _extends$1({}, props, {
	            theme
	          }), theme.modularCssLayers ? 'theme' : undefined);
	        });
	      }
	      if (!skipSx) {
	        expressionsWithDefaultTheme.push(systemSx);
	      }
	      const numOfCustomFnsApplied = expressionsWithDefaultTheme.length - expressions.length;
	      if (Array.isArray(styleArg) && numOfCustomFnsApplied > 0) {
	        const placeholders = new Array(numOfCustomFnsApplied).fill('');
	        // If the type is array, than we need to add placeholders in the template for the overrides, variants and the sx styles.
	        transformedStyleArg = [...styleArg, ...placeholders];
	        transformedStyleArg.raw = [...styleArg.raw, ...placeholders];
	      }
	      const Component = defaultStyledResolver(transformedStyleArg, ...expressionsWithDefaultTheme);
	      if (tag.muiName) {
	        Component.muiName = tag.muiName;
	      }
	      return Component;
	    };
	    if (defaultStyledResolver.withConfig) {
	      muiStyledResolver.withConfig = defaultStyledResolver.withConfig;
	    }
	    return muiStyledResolver;
	  };
	}

	const styled$2 = createStyled$1();
	var systemStyled = styled$2;

	/**
	 * Add keys, values of `defaultProps` that does not exist in `props`
	 * @param {object} defaultProps
	 * @param {object} props
	 * @returns {object} resolved props
	 */
	function resolveProps(defaultProps, props) {
	  const output = _extends$1({}, props);
	  Object.keys(defaultProps).forEach(propName => {
	    if (propName.toString().match(/^(components|slots)$/)) {
	      output[propName] = _extends$1({}, defaultProps[propName], output[propName]);
	    } else if (propName.toString().match(/^(componentsProps|slotProps)$/)) {
	      const defaultSlotProps = defaultProps[propName] || {};
	      const slotProps = props[propName];
	      output[propName] = {};
	      if (!slotProps || !Object.keys(slotProps)) {
	        // Reduce the iteration if the slot props is empty
	        output[propName] = defaultSlotProps;
	      } else if (!defaultSlotProps || !Object.keys(defaultSlotProps)) {
	        // Reduce the iteration if the default slot props is empty
	        output[propName] = slotProps;
	      } else {
	        output[propName] = _extends$1({}, slotProps);
	        Object.keys(defaultSlotProps).forEach(slotPropName => {
	          output[propName][slotPropName] = resolveProps(defaultSlotProps[slotPropName], slotProps[slotPropName]);
	        });
	      }
	    } else if (output[propName] === undefined) {
	      output[propName] = defaultProps[propName];
	    }
	  });
	  return output;
	}

	function getThemeProps$1(params) {
	  const {
	    theme,
	    name,
	    props
	  } = params;
	  if (!theme || !theme.components || !theme.components[name] || !theme.components[name].defaultProps) {
	    return props;
	  }
	  return resolveProps(theme.components[name].defaultProps, props);
	}

	function useThemeProps(_ref) {
	  let {
	    props,
	    name,
	    defaultTheme,
	    themeId
	  } = _ref;
	  let theme = useTheme$2(defaultTheme);
	  if (themeId) {
	    theme = theme[themeId] || theme;
	  }
	  const mergedProps = getThemeProps$1({
	    theme,
	    name,
	    props
	  });
	  return mergedProps;
	}

	/**
	 * A version of `React.useLayoutEffect` that does not show a warning when server-side rendering.
	 * This is useful for effects that are only needed for client-side rendering but not for SSR.
	 *
	 * Before you use this hook, make sure to read https://gist.github.com/gaearon/e7d97cdf38a2907924ea12e4ebdf3c85
	 * and confirm it doesn't apply to your use-case.
	 */
	const useEnhancedEffect = typeof window !== 'undefined' ? react.useLayoutEffect : react.useEffect;
	var useEnhancedEffect$1 = useEnhancedEffect;

	function clamp$2(val) {
	  let min = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : Number.MIN_SAFE_INTEGER;
	  let max = arguments.length > 2 && arguments[2] !== undefined ? arguments[2] : Number.MAX_SAFE_INTEGER;
	  return Math.max(min, Math.min(val, max));
	}

	var clamp$1 = /*#__PURE__*/Object.freeze({
		__proto__: null,
		'default': clamp$2
	});

	/**
	 * Safe chained function.
	 *
	 * Will only create a new function if needed,
	 * otherwise will pass back existing functions or null.
	 */
	function createChainedFunction() {
	  for (var _len = arguments.length, funcs = new Array(_len), _key = 0; _key < _len; _key++) {
	    funcs[_key] = arguments[_key];
	  }
	  return funcs.reduce((acc, func) => {
	    if (func == null) {
	      return acc;
	    }
	    return function chainedFunction() {
	      for (var _len2 = arguments.length, args = new Array(_len2), _key2 = 0; _key2 < _len2; _key2++) {
	        args[_key2] = arguments[_key2];
	      }
	      acc.apply(this, args);
	      func.apply(this, args);
	    };
	  }, () => {});
	}

	// Corresponds to 10 frames at 60 Hz.
	// A few bytes payload overhead when lodash/debounce is ~3 kB and debounce ~300 B.
	function debounce(func) {
	  let wait = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : 166;
	  let timeout;
	  function debounced() {
	    for (var _len = arguments.length, args = new Array(_len), _key = 0; _key < _len; _key++) {
	      args[_key] = arguments[_key];
	    }
	    const later = () => {
	      // @ts-ignore
	      func.apply(this, args);
	    };
	    clearTimeout(timeout);
	    timeout = setTimeout(later, wait);
	  }
	  debounced.clear = () => {
	    clearTimeout(timeout);
	  };
	  return debounced;
	}

	function deprecatedPropType(validator, reason) {
	  {
	    return () => null;
	  }
	}

	function isMuiElement(element, muiNames) {
	  var _muiName, _element$type;
	  return /*#__PURE__*/ /*#__PURE__*/react.isValidElement(element) && muiNames.indexOf(
	  // For server components `muiName` is avaialble in element.type._payload.value.muiName
	  // relevant info - https://github.com/facebook/react/blob/2807d781a08db8e9873687fccc25c0f12b4fb3d4/packages/react/src/ReactLazy.js#L45
	  // eslint-disable-next-line no-underscore-dangle
	  (_muiName = element.type.muiName) != null ? _muiName : (_element$type = element.type) == null || (_element$type = _element$type._payload) == null || (_element$type = _element$type.value) == null ? void 0 : _element$type.muiName) !== -1;
	}

	function ownerDocument(node) {
	  return node && node.ownerDocument || document;
	}

	function ownerWindow(node) {
	  const doc = ownerDocument(node);
	  return doc.defaultView || window;
	}

	function requirePropFactory(componentNameInError, Component) {
	  {
	    return () => null;
	  }
	}

	/**
	 * TODO v5: consider making it private
	 *
	 * passes {value} to {ref}
	 *
	 * WARNING: Be sure to only call this inside a callback that is passed as a ref.
	 * Otherwise, make sure to cleanup the previous {ref} if it changes. See
	 * https://github.com/mui/material-ui/issues/13539
	 *
	 * Useful if you want to expose the ref of an inner component to the public API
	 * while still using it inside the component.
	 * @param ref A ref callback or ref object. If anything falsy, this is a no-op.
	 */
	function setRef(ref, value) {
	  if (typeof ref === 'function') {
	    ref(value);
	  } else if (ref) {
	    ref.current = value;
	  }
	}

	let globalId = 0;
	function useGlobalId(idOverride) {
	  const [defaultId, setDefaultId] = react.useState(idOverride);
	  const id = idOverride || defaultId;
	  react.useEffect(() => {
	    if (defaultId == null) {
	      // Fallback to this default id when possible.
	      // Use the incrementing value for client-side rendering only.
	      // We can't use it server-side.
	      // If you want to use random values please consider the Birthday Problem: https://en.wikipedia.org/wiki/Birthday_problem
	      globalId += 1;
	      setDefaultId("mui-".concat(globalId));
	    }
	  }, [defaultId]);
	  return id;
	}

	// downstream bundlers may remove unnecessary concatenation, but won't remove toString call -- Workaround for https://github.com/webpack/webpack/issues/14814
	const maybeReactUseId = React['useId'.toString()];
	/**
	 *
	 * @example <div id={useId()} />
	 * @param idOverride
	 * @returns {string}
	 */
	function useId(idOverride) {
	  if (maybeReactUseId !== undefined) {
	    const reactId = maybeReactUseId();
	    return idOverride != null ? idOverride : reactId;
	  }
	  // eslint-disable-next-line react-hooks/rules-of-hooks -- `React.useId` is invariant at runtime.
	  return useGlobalId(idOverride);
	}

	function unsupportedProp(props, propName, componentName, location, propFullName) {
	  {
	    return null;
	  }
	}

	function useControlled(_ref) {
	  let {
	    controlled,
	    default: defaultProp,
	    name,
	    state = 'value'
	  } = _ref;
	  // isControlled is ignored in the hook dependency lists as it should never change.
	  const {
	    current: isControlled
	  } = react.useRef(controlled !== undefined);
	  const [valueState, setValue] = react.useState(defaultProp);
	  const value = isControlled ? controlled : valueState;
	  const setValueIfUncontrolled = react.useCallback(newValue => {
	    if (!isControlled) {
	      setValue(newValue);
	    }
	  }, []);
	  return [value, setValueIfUncontrolled];
	}

	/**
	 * Inspired by https://github.com/facebook/react/issues/14099#issuecomment-440013892
	 * See RFC in https://github.com/reactjs/rfcs/pull/220
	 */

	function useEventCallback(fn) {
	  const ref = react.useRef(fn);
	  useEnhancedEffect$1(() => {
	    ref.current = fn;
	  });
	  return react.useRef(function () {
	    return (
	      // @ts-expect-error hide `this`
	      (0, ref.current)(...arguments)
	    );
	  }).current;
	}

	function useForkRef() {
	  for (var _len = arguments.length, refs = new Array(_len), _key = 0; _key < _len; _key++) {
	    refs[_key] = arguments[_key];
	  }
	  /**
	   * This will create a new function if the refs passed to this hook change and are all defined.
	   * This means react will call the old forkRef with `null` and the new forkRef
	   * with the ref. Cleanup naturally emerges from this behavior.
	   */
	  return react.useMemo(() => {
	    if (refs.every(ref => ref == null)) {
	      return null;
	    }
	    return instance => {
	      refs.forEach(ref => {
	        setRef(ref, instance);
	      });
	    };
	    // eslint-disable-next-line react-hooks/exhaustive-deps
	  }, refs);
	}

	const UNINITIALIZED = {};

	/**
	 * A React.useRef() that is initialized lazily with a function. Note that it accepts an optional
	 * initialization argument, so the initialization function doesn't need to be an inline closure.
	 *
	 * @usage
	 *   const ref = useLazyRef(sortColumns, columns)
	 */
	function useLazyRef(init, initArg) {
	  const ref = react.useRef(UNINITIALIZED);
	  if (ref.current === UNINITIALIZED) {
	    ref.current = init(initArg);
	  }
	  return ref;
	}

	const EMPTY = [];

	/**
	 * A React.useEffect equivalent that runs once, when the component is mounted.
	 */
	function useOnMount(fn) {
	  /* eslint-disable react-hooks/exhaustive-deps */
	  react.useEffect(fn, EMPTY);
	  /* eslint-enable react-hooks/exhaustive-deps */
	}

	class Timeout {
	  constructor() {
	    this.currentId = null;
	    this.clear = () => {
	      if (this.currentId !== null) {
	        clearTimeout(this.currentId);
	        this.currentId = null;
	      }
	    };
	    this.disposeEffect = () => {
	      return this.clear;
	    };
	  }
	  static create() {
	    return new Timeout();
	  }
	  /**
	   * Executes `fn` after `delay`, clearing any previously scheduled call.
	   */
	  start(delay, fn) {
	    this.clear();
	    this.currentId = setTimeout(() => {
	      this.currentId = null;
	      fn();
	    }, delay);
	  }
	}
	function useTimeout() {
	  const timeout = useLazyRef(Timeout.create).current;
	  useOnMount(timeout.disposeEffect);
	  return timeout;
	}

	let hadKeyboardEvent = true;
	let hadFocusVisibleRecently = false;
	const hadFocusVisibleRecentlyTimeout = new Timeout();
	const inputTypesWhitelist = {
	  text: true,
	  search: true,
	  url: true,
	  tel: true,
	  email: true,
	  password: true,
	  number: true,
	  date: true,
	  month: true,
	  week: true,
	  time: true,
	  datetime: true,
	  'datetime-local': true
	};

	/**
	 * Computes whether the given element should automatically trigger the
	 * `focus-visible` class being added, i.e. whether it should always match
	 * `:focus-visible` when focused.
	 * @param {Element} node
	 * @returns {boolean}
	 */
	function focusTriggersKeyboardModality(node) {
	  const {
	    type,
	    tagName
	  } = node;
	  if (tagName === 'INPUT' && inputTypesWhitelist[type] && !node.readOnly) {
	    return true;
	  }
	  if (tagName === 'TEXTAREA' && !node.readOnly) {
	    return true;
	  }
	  if (node.isContentEditable) {
	    return true;
	  }
	  return false;
	}

	/**
	 * Keep track of our keyboard modality state with `hadKeyboardEvent`.
	 * If the most recent user interaction was via the keyboard;
	 * and the key press did not include a meta, alt/option, or control key;
	 * then the modality is keyboard. Otherwise, the modality is not keyboard.
	 * @param {KeyboardEvent} event
	 */
	function handleKeyDown(event) {
	  if (event.metaKey || event.altKey || event.ctrlKey) {
	    return;
	  }
	  hadKeyboardEvent = true;
	}

	/**
	 * If at any point a user clicks with a pointing device, ensure that we change
	 * the modality away from keyboard.
	 * This avoids the situation where a user presses a key on an already focused
	 * element, and then clicks on a different element, focusing it with a
	 * pointing device, while we still think we're in keyboard modality.
	 */
	function handlePointerDown() {
	  hadKeyboardEvent = false;
	}
	function handleVisibilityChange() {
	  if (this.visibilityState === 'hidden') {
	    // If the tab becomes active again, the browser will handle calling focus
	    // on the element (Safari actually calls it twice).
	    // If this tab change caused a blur on an element with focus-visible,
	    // re-apply the class when the user switches back to the tab.
	    if (hadFocusVisibleRecently) {
	      hadKeyboardEvent = true;
	    }
	  }
	}
	function prepare(doc) {
	  doc.addEventListener('keydown', handleKeyDown, true);
	  doc.addEventListener('mousedown', handlePointerDown, true);
	  doc.addEventListener('pointerdown', handlePointerDown, true);
	  doc.addEventListener('touchstart', handlePointerDown, true);
	  doc.addEventListener('visibilitychange', handleVisibilityChange, true);
	}
	function isFocusVisible(event) {
	  const {
	    target
	  } = event;
	  try {
	    return target.matches(':focus-visible');
	  } catch (error) {
	    // Browsers not implementing :focus-visible will throw a SyntaxError.
	    // We use our own heuristic for those browsers.
	    // Rethrow might be better if it's not the expected error but do we really
	    // want to crash if focus-visible malfunctioned?
	  }

	  // No need for validFocusTarget check. The user does that by attaching it to
	  // focusable events only.
	  return hadKeyboardEvent || focusTriggersKeyboardModality(target);
	}
	function useIsFocusVisible() {
	  const ref = react.useCallback(node => {
	    if (node != null) {
	      prepare(node.ownerDocument);
	    }
	  }, []);
	  const isFocusVisibleRef = react.useRef(false);

	  /**
	   * Should be called if a blur event is fired
	   */
	  function handleBlurVisible() {
	    // checking against potential state variable does not suffice if we focus and blur synchronously.
	    // React wouldn't have time to trigger a re-render so `focusVisible` would be stale.
	    // Ideally we would adjust `isFocusVisible(event)` to look at `relatedTarget` for blur events.
	    // This doesn't work in IE11 due to https://github.com/facebook/react/issues/3751
	    // TODO: check again if React releases their internal changes to focus event handling (https://github.com/facebook/react/pull/19186).
	    if (isFocusVisibleRef.current) {
	      // To detect a tab/window switch, we look for a blur event followed
	      // rapidly by a visibility change.
	      // If we don't see a visibility change within 100ms, it's probably a
	      // regular focus change.
	      hadFocusVisibleRecently = true;
	      hadFocusVisibleRecentlyTimeout.start(100, () => {
	        hadFocusVisibleRecently = false;
	      });
	      isFocusVisibleRef.current = false;
	      return true;
	    }
	    return false;
	  }

	  /**
	   * Should be called if a blur event is fired
	   */
	  function handleFocusVisible(event) {
	    if (isFocusVisible(event)) {
	      isFocusVisibleRef.current = true;
	      return true;
	    }
	    return false;
	  }
	  return {
	    isFocusVisibleRef,
	    onFocus: handleFocusVisible,
	    onBlur: handleBlurVisible,
	    ref
	  };
	}

	// Source from https://github.com/alitaheri/normalize-scroll-left
	let cachedType;

	/**
	 * Based on the jquery plugin https://github.com/othree/jquery.rtl-scroll-type
	 *
	 * Types of scrollLeft, assuming scrollWidth=100 and direction is rtl.
	 *
	 * Type             | <- Most Left | Most Right -> | Initial
	 * ---------------- | ------------ | ------------- | -------
	 * default          | 0            | 100           | 100
	 * negative (spec*) | -100         | 0             | 0
	 * reverse          | 100          | 0             | 0
	 *
	 * Edge 85: default
	 * Safari 14: negative
	 * Chrome 85: negative
	 * Firefox 81: negative
	 * IE11: reverse
	 *
	 * spec* https://drafts.csswg.org/cssom-view/#dom-window-scroll
	 */
	function detectScrollType() {
	  if (cachedType) {
	    return cachedType;
	  }
	  const dummy = document.createElement('div');
	  const container = document.createElement('div');
	  container.style.width = '10px';
	  container.style.height = '1px';
	  dummy.appendChild(container);
	  dummy.dir = 'rtl';
	  dummy.style.fontSize = '14px';
	  dummy.style.width = '4px';
	  dummy.style.height = '1px';
	  dummy.style.position = 'absolute';
	  dummy.style.top = '-1000px';
	  dummy.style.overflow = 'scroll';
	  document.body.appendChild(dummy);
	  cachedType = 'reverse';
	  if (dummy.scrollLeft > 0) {
	    cachedType = 'default';
	  } else {
	    dummy.scrollLeft = 1;
	    if (dummy.scrollLeft === 0) {
	      cachedType = 'negative';
	    }
	  }
	  document.body.removeChild(dummy);
	  return cachedType;
	}

	// Based on https://stackoverflow.com/a/24394376
	function getNormalizedScrollLeft(element, direction) {
	  const scrollLeft = element.scrollLeft;

	  // Perform the calculations only when direction is rtl to avoid messing up the ltr behavior
	  if (direction !== 'rtl') {
	    return scrollLeft;
	  }
	  const type = detectScrollType();
	  switch (type) {
	    case 'negative':
	      return element.scrollWidth - element.clientWidth + scrollLeft;
	    case 'reverse':
	      return element.scrollWidth - element.clientWidth - scrollLeft;
	    default:
	      return scrollLeft;
	  }
	}

	/**
	 * Gets only the valid children of a component,
	 * and ignores any nullish or falsy child.
	 *
	 * @param children the children
	 */
	function getValidReactChildren(children) {
	  return react.Children.toArray(children).filter(child => /*#__PURE__*/react.isValidElement(child));
	}

	const visuallyHidden = {
	  border: 0,
	  clip: 'rect(0 0 0 0)',
	  height: '1px',
	  margin: '-1px',
	  overflow: 'hidden',
	  padding: 0,
	  position: 'absolute',
	  whiteSpace: 'nowrap',
	  width: '1px'
	};
	var visuallyHidden$1 = visuallyHidden;

	function composeClasses(slots, getUtilityClass) {
	  let classes = arguments.length > 2 && arguments[2] !== undefined ? arguments[2] : undefined;
	  const output = {};
	  Object.keys(slots).forEach(
	  // `Object.keys(slots)` can't be wider than `T` because we infer `T` from `slots`.
	  // @ts-expect-error https://github.com/microsoft/TypeScript/pull/12253#issuecomment-263132208
	  slot => {
	    output[slot] = slots[slot].reduce((acc, key) => {
	      if (key) {
	        const utilityClass = getUtilityClass(key);
	        if (utilityClass !== '') {
	          acc.push(utilityClass);
	        }
	        if (classes && classes[key]) {
	          acc.push(classes[key]);
	        }
	      }
	      return acc;
	    }, []).join(' ');
	  });
	  return output;
	}

	/**
	 * Determines if a given element is a DOM element name (i.e. not a React component).
	 */
	function isHostComponent(element) {
	  return typeof element === 'string';
	}

	/**
	 * Type of the ownerState based on the type of an element it applies to.
	 * This resolves to the provided OwnerState for React components and `undefined` for host components.
	 * Falls back to `OwnerState | undefined` when the exact type can't be determined in development time.
	 */

	/**
	 * Appends the ownerState object to the props, merging with the existing one if necessary.
	 *
	 * @param elementType Type of the element that owns the `existingProps`. If the element is a DOM node or undefined, `ownerState` is not applied.
	 * @param otherProps Props of the element.
	 * @param ownerState
	 */
	function appendOwnerState(elementType, otherProps, ownerState) {
	  if (elementType === undefined || isHostComponent(elementType)) {
	    return otherProps;
	  }
	  return _extends$1({}, otherProps, {
	    ownerState: _extends$1({}, otherProps.ownerState, ownerState)
	  });
	}

	/**
	 * Extracts event handlers from a given object.
	 * A prop is considered an event handler if it is a function and its name starts with `on`.
	 *
	 * @param object An object to extract event handlers from.
	 * @param excludeKeys An array of keys to exclude from the returned object.
	 */
	function extractEventHandlers(object) {
	  let excludeKeys = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : [];
	  if (object === undefined) {
	    return {};
	  }
	  const result = {};
	  Object.keys(object).filter(prop => prop.match(/^on[A-Z]/) && typeof object[prop] === 'function' && !excludeKeys.includes(prop)).forEach(prop => {
	    result[prop] = object[prop];
	  });
	  return result;
	}

	/**
	 * Removes event handlers from the given object.
	 * A field is considered an event handler if it is a function with a name beginning with `on`.
	 *
	 * @param object Object to remove event handlers from.
	 * @returns Object with event handlers removed.
	 */
	function omitEventHandlers(object) {
	  if (object === undefined) {
	    return {};
	  }
	  const result = {};
	  Object.keys(object).filter(prop => !(prop.match(/^on[A-Z]/) && typeof object[prop] === 'function')).forEach(prop => {
	    result[prop] = object[prop];
	  });
	  return result;
	}

	/**
	 * Merges the slot component internal props (usually coming from a hook)
	 * with the externally provided ones.
	 *
	 * The merge order is (the latter overrides the former):
	 * 1. The internal props (specified as a getter function to work with get*Props hook result)
	 * 2. Additional props (specified internally on a Base UI component)
	 * 3. External props specified on the owner component. These should only be used on a root slot.
	 * 4. External props specified in the `slotProps.*` prop.
	 * 5. The `className` prop - combined from all the above.
	 * @param parameters
	 * @returns
	 */
	function mergeSlotProps(parameters) {
	  const {
	    getSlotProps,
	    additionalProps,
	    externalSlotProps,
	    externalForwardedProps,
	    className
	  } = parameters;
	  if (!getSlotProps) {
	    // The simpler case - getSlotProps is not defined, so no internal event handlers are defined,
	    // so we can simply merge all the props without having to worry about extracting event handlers.
	    const joinedClasses = clsx(additionalProps == null ? void 0 : additionalProps.className, className, externalForwardedProps == null ? void 0 : externalForwardedProps.className, externalSlotProps == null ? void 0 : externalSlotProps.className);
	    const mergedStyle = _extends$1({}, additionalProps == null ? void 0 : additionalProps.style, externalForwardedProps == null ? void 0 : externalForwardedProps.style, externalSlotProps == null ? void 0 : externalSlotProps.style);
	    const props = _extends$1({}, additionalProps, externalForwardedProps, externalSlotProps);
	    if (joinedClasses.length > 0) {
	      props.className = joinedClasses;
	    }
	    if (Object.keys(mergedStyle).length > 0) {
	      props.style = mergedStyle;
	    }
	    return {
	      props,
	      internalRef: undefined
	    };
	  }

	  // In this case, getSlotProps is responsible for calling the external event handlers.
	  // We don't need to include them in the merged props because of this.

	  const eventHandlers = extractEventHandlers(_extends$1({}, externalForwardedProps, externalSlotProps));
	  const componentsPropsWithoutEventHandlers = omitEventHandlers(externalSlotProps);
	  const otherPropsWithoutEventHandlers = omitEventHandlers(externalForwardedProps);
	  const internalSlotProps = getSlotProps(eventHandlers);

	  // The order of classes is important here.
	  // Emotion (that we use in libraries consuming Base UI) depends on this order
	  // to properly override style. It requires the most important classes to be last
	  // (see https://github.com/mui/material-ui/pull/33205) for the related discussion.
	  const joinedClasses = clsx(internalSlotProps == null ? void 0 : internalSlotProps.className, additionalProps == null ? void 0 : additionalProps.className, className, externalForwardedProps == null ? void 0 : externalForwardedProps.className, externalSlotProps == null ? void 0 : externalSlotProps.className);
	  const mergedStyle = _extends$1({}, internalSlotProps == null ? void 0 : internalSlotProps.style, additionalProps == null ? void 0 : additionalProps.style, externalForwardedProps == null ? void 0 : externalForwardedProps.style, externalSlotProps == null ? void 0 : externalSlotProps.style);
	  const props = _extends$1({}, internalSlotProps, additionalProps, otherPropsWithoutEventHandlers, componentsPropsWithoutEventHandlers);
	  if (joinedClasses.length > 0) {
	    props.className = joinedClasses;
	  }
	  if (Object.keys(mergedStyle).length > 0) {
	    props.style = mergedStyle;
	  }
	  return {
	    props,
	    internalRef: internalSlotProps.ref
	  };
	}

	/**
	 * If `componentProps` is a function, calls it with the provided `ownerState`.
	 * Otherwise, just returns `componentProps`.
	 */
	function resolveComponentProps(componentProps, ownerState, slotState) {
	  if (typeof componentProps === 'function') {
	    return componentProps(ownerState, slotState);
	  }
	  return componentProps;
	}

	const _excluded$m = ["elementType", "externalSlotProps", "ownerState", "skipResolvingSlotProps"];
	/**
	 * @ignore - do not document.
	 * Builds the props to be passed into the slot of an unstyled component.
	 * It merges the internal props of the component with the ones supplied by the user, allowing to customize the behavior.
	 * If the slot component is not a host component, it also merges in the `ownerState`.
	 *
	 * @param parameters.getSlotProps - A function that returns the props to be passed to the slot component.
	 */
	function useSlotProps(parameters) {
	  var _parameters$additiona;
	  const {
	      elementType,
	      externalSlotProps,
	      ownerState,
	      skipResolvingSlotProps = false
	    } = parameters,
	    rest = _objectWithoutPropertiesLoose$1(parameters, _excluded$m);
	  const resolvedComponentsProps = skipResolvingSlotProps ? {} : resolveComponentProps(externalSlotProps, ownerState);
	  const {
	    props: mergedProps,
	    internalRef
	  } = mergeSlotProps(_extends$1({}, rest, {
	    externalSlotProps: resolvedComponentsProps
	  }));
	  const ref = useForkRef(internalRef, resolvedComponentsProps == null ? void 0 : resolvedComponentsProps.ref, (_parameters$additiona = parameters.additionalProps) == null ? void 0 : _parameters$additiona.ref);
	  const props = appendOwnerState(elementType, _extends$1({}, mergedProps, {
	    ref
	  }), ownerState);
	  return props;
	}

	const ThemeContext = /*#__PURE__*/react.createContext(null);
	var ThemeContext$1 = ThemeContext;

	function useTheme$1() {
	  const theme = react.useContext(ThemeContext$1);
	  return theme;
	}

	const hasSymbol = typeof Symbol === 'function' && Symbol.for;
	var nested = hasSymbol ? Symbol.for('mui.nested') : '__THEME_NESTED__';

	function mergeOuterLocalTheme(outerTheme, localTheme) {
	  if (typeof localTheme === 'function') {
	    const mergedTheme = localTheme(outerTheme);
	    return mergedTheme;
	  }
	  return _extends$1({}, outerTheme, localTheme);
	}

	/**
	 * This component takes a `theme` prop.
	 * It makes the `theme` available down the React tree thanks to React context.
	 * This component should preferably be used at **the root of your component tree**.
	 */
	function ThemeProvider$2(props) {
	  const {
	    children,
	    theme: localTheme
	  } = props;
	  const outerTheme = useTheme$1();
	  const theme = react.useMemo(() => {
	    const output = outerTheme === null ? localTheme : mergeOuterLocalTheme(outerTheme, localTheme);
	    if (output != null) {
	      output[nested] = outerTheme !== null;
	    }
	    return output;
	  }, [localTheme, outerTheme]);
	  return /*#__PURE__*/jsxRuntime.jsx(ThemeContext$1.Provider, {
	    value: theme,
	    children: children
	  });
	}

	const _excluded$l = ["value"];
	const RtlContext = /*#__PURE__*/react.createContext();
	function RtlProvider(_ref) {
	  let {
	      value
	    } = _ref,
	    props = _objectWithoutPropertiesLoose$1(_ref, _excluded$l);
	  return /*#__PURE__*/jsxRuntime.jsx(RtlContext.Provider, _extends$1({
	    value: value != null ? value : true
	  }, props));
	}
	const useRtl = () => {
	  const value = react.useContext(RtlContext);
	  return value != null ? value : false;
	};

	const PropsContext = /*#__PURE__*/react.createContext(undefined);
	function DefaultPropsProvider(_ref) {
	  let {
	    value,
	    children
	  } = _ref;
	  return /*#__PURE__*/jsxRuntime.jsx(PropsContext.Provider, {
	    value: value,
	    children: children
	  });
	}
	function getThemeProps(params) {
	  const {
	    theme,
	    name,
	    props
	  } = params;
	  if (!theme || !theme.components || !theme.components[name]) {
	    return props;
	  }
	  const config = theme.components[name];
	  if (config.defaultProps) {
	    // compatible with v5 signature
	    return resolveProps(config.defaultProps, props);
	  }
	  if (!config.styleOverrides && !config.variants) {
	    // v6 signature, no property 'defaultProps'
	    return resolveProps(config, props);
	  }
	  return props;
	}
	function useDefaultProps$1(_ref2) {
	  let {
	    props,
	    name
	  } = _ref2;
	  const ctx = react.useContext(PropsContext);
	  return getThemeProps({
	    props,
	    name,
	    theme: {
	      components: ctx
	    }
	  });
	}

	function useLayerOrder(theme) {
	  const upperTheme = useTheme$3();
	  const id = useId() || '';
	  const {
	    modularCssLayers
	  } = theme;
	  let layerOrder = 'mui.global, mui.components, mui.theme, mui.custom, mui.sx';
	  if (!modularCssLayers || upperTheme !== null) {
	    // skip this hook if upper theme exists.
	    layerOrder = '';
	  } else if (typeof modularCssLayers === 'string') {
	    layerOrder = modularCssLayers.replace(/mui(?!\.)/g, layerOrder);
	  } else {
	    layerOrder = "@layer ".concat(layerOrder, ";");
	  }
	  useEnhancedEffect$1(() => {
	    const head = document.querySelector('head');
	    if (!head) {
	      return;
	    }
	    const firstChild = head.firstChild;
	    if (layerOrder) {
	      var _firstChild$hasAttrib;
	      // Only insert if first child doesn't have data-mui-layer-order attribute
	      if (firstChild && (_firstChild$hasAttrib = firstChild.hasAttribute) != null && _firstChild$hasAttrib.call(firstChild, 'data-mui-layer-order') && firstChild.getAttribute('data-mui-layer-order') === id) {
	        return;
	      }
	      const styleElement = document.createElement('style');
	      styleElement.setAttribute('data-mui-layer-order', id);
	      styleElement.textContent = layerOrder;
	      head.prepend(styleElement);
	    } else {
	      var _head$querySelector;
	      (_head$querySelector = head.querySelector("style[data-mui-layer-order=\"".concat(id, "\"]"))) == null || _head$querySelector.remove();
	    }
	  }, [layerOrder, id]);
	  if (!layerOrder) {
	    return null;
	  }
	  return /*#__PURE__*/jsxRuntime.jsx(GlobalStyles, {
	    styles: layerOrder
	  });
	}

	const EMPTY_THEME = {};
	function useThemeScoping(themeId, upperTheme, localTheme) {
	  let isPrivate = arguments.length > 3 && arguments[3] !== undefined ? arguments[3] : false;
	  return react.useMemo(() => {
	    const resolvedTheme = themeId ? upperTheme[themeId] || upperTheme : upperTheme;
	    if (typeof localTheme === 'function') {
	      const mergedTheme = localTheme(resolvedTheme);
	      const result = themeId ? _extends$1({}, upperTheme, {
	        [themeId]: mergedTheme
	      }) : mergedTheme;
	      // must return a function for the private theme to NOT merge with the upper theme.
	      // see the test case "use provided theme from a callback" in ThemeProvider.test.js
	      if (isPrivate) {
	        return () => result;
	      }
	      return result;
	    }
	    return themeId ? _extends$1({}, upperTheme, {
	      [themeId]: localTheme
	    }) : _extends$1({}, upperTheme, localTheme);
	  }, [themeId, upperTheme, localTheme, isPrivate]);
	}

	/**
	 * This component makes the `theme` available down the React tree.
	 * It should preferably be used at **the root of your component tree**.
	 *
	 * <ThemeProvider theme={theme}> // existing use case
	 * <ThemeProvider theme={{ id: theme }}> // theme scoping
	 */
	function ThemeProvider$1(props) {
	  const {
	    children,
	    theme: localTheme,
	    themeId
	  } = props;
	  const upperTheme = useTheme$3(EMPTY_THEME);
	  const upperPrivateTheme = useTheme$1() || EMPTY_THEME;
	  const engineTheme = useThemeScoping(themeId, upperTheme, localTheme);
	  const privateTheme = useThemeScoping(themeId, upperPrivateTheme, localTheme, true);
	  const rtlValue = engineTheme.direction === 'rtl';
	  const layerOrder = useLayerOrder(engineTheme);
	  return /*#__PURE__*/jsxRuntime.jsx(ThemeProvider$2, {
	    theme: privateTheme,
	    children: /*#__PURE__*/jsxRuntime.jsx(ThemeContext$2.Provider, {
	      value: engineTheme,
	      children: /*#__PURE__*/jsxRuntime.jsx(RtlProvider, {
	        value: rtlValue,
	        children: /*#__PURE__*/jsxRuntime.jsxs(DefaultPropsProvider, {
	          value: engineTheme == null ? void 0 : engineTheme.components,
	          children: [layerOrder, children]
	        })
	      })
	    })
	  });
	}

	const _excluded$k = ["component", "direction", "spacing", "divider", "children", "className", "useFlexGap"];
	const defaultTheme$3 = createTheme$2();
	// widening Theme to any so that the consumer can own the theme structure.
	const defaultCreateStyledComponent = systemStyled('div', {
	  name: 'MuiStack',
	  slot: 'Root',
	  overridesResolver: (props, styles) => styles.root
	});
	function useThemePropsDefault(props) {
	  return useThemeProps({
	    props,
	    name: 'MuiStack',
	    defaultTheme: defaultTheme$3
	  });
	}

	/**
	 * Return an array with the separator React element interspersed between
	 * each React node of the input children.
	 *
	 * > joinChildren([1,2,3], 0)
	 * [1,0,2,0,3]
	 */
	function joinChildren(children, separator) {
	  const childrenArray = react.Children.toArray(children).filter(Boolean);
	  return childrenArray.reduce((output, child, index) => {
	    output.push(child);
	    if (index < childrenArray.length - 1) {
	      output.push(/*#__PURE__*/react.cloneElement(separator, {
	        key: "separator-".concat(index)
	      }));
	    }
	    return output;
	  }, []);
	}
	const getSideFromDirection = direction => {
	  return {
	    row: 'Left',
	    'row-reverse': 'Right',
	    column: 'Top',
	    'column-reverse': 'Bottom'
	  }[direction];
	};
	const style = _ref => {
	  let {
	    ownerState,
	    theme
	  } = _ref;
	  let styles = _extends$1({
	    display: 'flex',
	    flexDirection: 'column'
	  }, handleBreakpoints({
	    theme
	  }, resolveBreakpointValues({
	    values: ownerState.direction,
	    breakpoints: theme.breakpoints.values
	  }), propValue => ({
	    flexDirection: propValue
	  })));
	  if (ownerState.spacing) {
	    const transformer = createUnarySpacing(theme);
	    const base = Object.keys(theme.breakpoints.values).reduce((acc, breakpoint) => {
	      if (typeof ownerState.spacing === 'object' && ownerState.spacing[breakpoint] != null || typeof ownerState.direction === 'object' && ownerState.direction[breakpoint] != null) {
	        acc[breakpoint] = true;
	      }
	      return acc;
	    }, {});
	    const directionValues = resolveBreakpointValues({
	      values: ownerState.direction,
	      base
	    });
	    const spacingValues = resolveBreakpointValues({
	      values: ownerState.spacing,
	      base
	    });
	    if (typeof directionValues === 'object') {
	      Object.keys(directionValues).forEach((breakpoint, index, breakpoints) => {
	        const directionValue = directionValues[breakpoint];
	        if (!directionValue) {
	          const previousDirectionValue = index > 0 ? directionValues[breakpoints[index - 1]] : 'column';
	          directionValues[breakpoint] = previousDirectionValue;
	        }
	      });
	    }
	    const styleFromPropValue = (propValue, breakpoint) => {
	      if (ownerState.useFlexGap) {
	        return {
	          gap: getValue(transformer, propValue)
	        };
	      }
	      return {
	        // The useFlexGap={false} implement relies on each child to give up control of the margin.
	        // We need to reset the margin to avoid double spacing.
	        '& > :not(style):not(style)': {
	          margin: 0
	        },
	        '& > :not(style) ~ :not(style)': {
	          ["margin".concat(getSideFromDirection(breakpoint ? directionValues[breakpoint] : ownerState.direction))]: getValue(transformer, propValue)
	        }
	      };
	    };
	    styles = deepmerge$1(styles, handleBreakpoints({
	      theme
	    }, spacingValues, styleFromPropValue));
	  }
	  styles = mergeBreakpointsInOrder(theme.breakpoints, styles);
	  return styles;
	};
	function createStack() {
	  let options = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : {};
	  const {
	    // This will allow adding custom styled fn (for example for custom sx style function)
	    createStyledComponent = defaultCreateStyledComponent,
	    useThemeProps = useThemePropsDefault,
	    componentName = 'MuiStack'
	  } = options;
	  const useUtilityClasses = () => {
	    const slots = {
	      root: ['root']
	    };
	    return composeClasses(slots, slot => generateUtilityClass(componentName, slot), {});
	  };
	  const StackRoot = createStyledComponent(style);
	  const Stack = /*#__PURE__*/react.forwardRef(function Grid(inProps, ref) {
	    const themeProps = useThemeProps(inProps);
	    const props = extendSxProp(themeProps); // `color` type conflicts with html color attribute.
	    const {
	        component = 'div',
	        direction = 'column',
	        spacing = 0,
	        divider,
	        children,
	        className,
	        useFlexGap = false
	      } = props,
	      other = _objectWithoutPropertiesLoose$1(props, _excluded$k);
	    const ownerState = {
	      direction,
	      spacing,
	      useFlexGap
	    };
	    const classes = useUtilityClasses();
	    return /*#__PURE__*/jsxRuntime.jsx(StackRoot, _extends$1({
	      as: component,
	      ownerState: ownerState,
	      ref: ref,
	      className: clsx(classes.root, className)
	    }, other, {
	      children: divider ? joinChildren(children, divider) : children
	    }));
	  });
	  return Stack;
	}

	function createMixins(breakpoints, mixins) {
	  return _extends$1({
	    toolbar: {
	      minHeight: 56,
	      [breakpoints.up('xs')]: {
	        '@media (orientation: landscape)': {
	          minHeight: 48
	        }
	      },
	      [breakpoints.up('sm')]: {
	        minHeight: 64
	      }
	    }
	  }, mixins);
	}

	var interopRequireDefault = createCommonjsModule(function (module) {
	  function _interopRequireDefault(e) {
	    return e && e.__esModule ? e : {
	      "default": e
	    };
	  }
	  module.exports = _interopRequireDefault, module.exports.__esModule = true, module.exports["default"] = module.exports;
	});

	var require$$0$1 = /*@__PURE__*/getAugmentedNamespace(formatMuiErrorMessage);

	var require$$1 = /*@__PURE__*/getAugmentedNamespace(clamp$1);

	var colorManipulator = createCommonjsModule(function (module, exports) {

	  Object.defineProperty(exports, "__esModule", {
	    value: true
	  });
	  exports.alpha = alpha;
	  exports.blend = blend;
	  exports.colorChannel = void 0;
	  exports.darken = darken;
	  exports.decomposeColor = decomposeColor;
	  exports.emphasize = emphasize;
	  exports.getContrastRatio = getContrastRatio;
	  exports.getLuminance = getLuminance;
	  exports.hexToRgb = hexToRgb;
	  exports.hslToRgb = hslToRgb;
	  exports.lighten = lighten;
	  exports.private_safeAlpha = private_safeAlpha;
	  exports.private_safeColorChannel = void 0;
	  exports.private_safeDarken = private_safeDarken;
	  exports.private_safeEmphasize = private_safeEmphasize;
	  exports.private_safeLighten = private_safeLighten;
	  exports.recomposeColor = recomposeColor;
	  exports.rgbToHex = rgbToHex;
	  var _formatMuiErrorMessage2 = interopRequireDefault(require$$0$1);
	  var _clamp = interopRequireDefault(require$$1);
	  /* eslint-disable @typescript-eslint/naming-convention */

	  /**
	   * Returns a number whose value is limited to the given range.
	   * @param {number} value The value to be clamped
	   * @param {number} min The lower boundary of the output range
	   * @param {number} max The upper boundary of the output range
	   * @returns {number} A number in the range [min, max]
	   */
	  function clampWrapper(value) {
	    let min = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : 0;
	    let max = arguments.length > 2 && arguments[2] !== undefined ? arguments[2] : 1;
	    return (0, _clamp.default)(value, min, max);
	  }

	  /**
	   * Converts a color from CSS hex format to CSS rgb format.
	   * @param {string} color - Hex color, i.e. #nnn or #nnnnnn
	   * @returns {string} A CSS rgb color string
	   */
	  function hexToRgb(color) {
	    color = color.slice(1);
	    const re = new RegExp(".{1,".concat(color.length >= 6 ? 2 : 1, "}"), 'g');
	    let colors = color.match(re);
	    if (colors && colors[0].length === 1) {
	      colors = colors.map(n => n + n);
	    }
	    return colors ? "rgb".concat(colors.length === 4 ? 'a' : '', "(").concat(colors.map((n, index) => {
	      return index < 3 ? parseInt(n, 16) : Math.round(parseInt(n, 16) / 255 * 1000) / 1000;
	    }).join(', '), ")") : '';
	  }
	  function intToHex(int) {
	    const hex = int.toString(16);
	    return hex.length === 1 ? "0".concat(hex) : hex;
	  }

	  /**
	   * Returns an object with the type and values of a color.
	   *
	   * Note: Does not support rgb % values.
	   * @param {string} color - CSS color, i.e. one of: #nnn, #nnnnnn, rgb(), rgba(), hsl(), hsla(), color()
	   * @returns {object} - A MUI color object: {type: string, values: number[]}
	   */
	  function decomposeColor(color) {
	    // Idempotent
	    if (color.type) {
	      return color;
	    }
	    if (color.charAt(0) === '#') {
	      return decomposeColor(hexToRgb(color));
	    }
	    const marker = color.indexOf('(');
	    const type = color.substring(0, marker);
	    if (['rgb', 'rgba', 'hsl', 'hsla', 'color'].indexOf(type) === -1) {
	      throw new Error((0, _formatMuiErrorMessage2.default)(9, color));
	    }
	    let values = color.substring(marker + 1, color.length - 1);
	    let colorSpace;
	    if (type === 'color') {
	      values = values.split(' ');
	      colorSpace = values.shift();
	      if (values.length === 4 && values[3].charAt(0) === '/') {
	        values[3] = values[3].slice(1);
	      }
	      if (['srgb', 'display-p3', 'a98-rgb', 'prophoto-rgb', 'rec-2020'].indexOf(colorSpace) === -1) {
	        throw new Error((0, _formatMuiErrorMessage2.default)(10, colorSpace));
	      }
	    } else {
	      values = values.split(',');
	    }
	    values = values.map(value => parseFloat(value));
	    return {
	      type,
	      values,
	      colorSpace
	    };
	  }

	  /**
	   * Returns a channel created from the input color.
	   *
	   * @param {string} color - CSS color, i.e. one of: #nnn, #nnnnnn, rgb(), rgba(), hsl(), hsla(), color()
	   * @returns {string} - The channel for the color, that can be used in rgba or hsla colors
	   */
	  const colorChannel = color => {
	    const decomposedColor = decomposeColor(color);
	    return decomposedColor.values.slice(0, 3).map((val, idx) => decomposedColor.type.indexOf('hsl') !== -1 && idx !== 0 ? "".concat(val, "%") : val).join(' ');
	  };
	  exports.colorChannel = colorChannel;
	  const private_safeColorChannel = (color, warning) => {
	    try {
	      return colorChannel(color);
	    } catch (error) {
	      if (warning && "production" !== 'production') {
	        console.warn(warning);
	      }
	      return color;
	    }
	  };

	  /**
	   * Converts a color object with type and values to a string.
	   * @param {object} color - Decomposed color
	   * @param {string} color.type - One of: 'rgb', 'rgba', 'hsl', 'hsla', 'color'
	   * @param {array} color.values - [n,n,n] or [n,n,n,n]
	   * @returns {string} A CSS color string
	   */
	  exports.private_safeColorChannel = private_safeColorChannel;
	  function recomposeColor(color) {
	    const {
	      type,
	      colorSpace
	    } = color;
	    let {
	      values
	    } = color;
	    if (type.indexOf('rgb') !== -1) {
	      // Only convert the first 3 values to int (i.e. not alpha)
	      values = values.map((n, i) => i < 3 ? parseInt(n, 10) : n);
	    } else if (type.indexOf('hsl') !== -1) {
	      values[1] = "".concat(values[1], "%");
	      values[2] = "".concat(values[2], "%");
	    }
	    if (type.indexOf('color') !== -1) {
	      values = "".concat(colorSpace, " ").concat(values.join(' '));
	    } else {
	      values = "".concat(values.join(', '));
	    }
	    return "".concat(type, "(").concat(values, ")");
	  }

	  /**
	   * Converts a color from CSS rgb format to CSS hex format.
	   * @param {string} color - RGB color, i.e. rgb(n, n, n)
	   * @returns {string} A CSS rgb color string, i.e. #nnnnnn
	   */
	  function rgbToHex(color) {
	    // Idempotent
	    if (color.indexOf('#') === 0) {
	      return color;
	    }
	    const {
	      values
	    } = decomposeColor(color);
	    return "#".concat(values.map((n, i) => intToHex(i === 3 ? Math.round(255 * n) : n)).join(''));
	  }

	  /**
	   * Converts a color from hsl format to rgb format.
	   * @param {string} color - HSL color values
	   * @returns {string} rgb color values
	   */
	  function hslToRgb(color) {
	    color = decomposeColor(color);
	    const {
	      values
	    } = color;
	    const h = values[0];
	    const s = values[1] / 100;
	    const l = values[2] / 100;
	    const a = s * Math.min(l, 1 - l);
	    const f = function (n) {
	      let k = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : (n + h / 30) % 12;
	      return l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
	    };
	    let type = 'rgb';
	    const rgb = [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)];
	    if (color.type === 'hsla') {
	      type += 'a';
	      rgb.push(values[3]);
	    }
	    return recomposeColor({
	      type,
	      values: rgb
	    });
	  }
	  /**
	   * The relative brightness of any point in a color space,
	   * normalized to 0 for darkest black and 1 for lightest white.
	   *
	   * Formula: https://www.w3.org/TR/WCAG20-TECHS/G17.html#G17-tests
	   * @param {string} color - CSS color, i.e. one of: #nnn, #nnnnnn, rgb(), rgba(), hsl(), hsla(), color()
	   * @returns {number} The relative brightness of the color in the range 0 - 1
	   */
	  function getLuminance(color) {
	    color = decomposeColor(color);
	    let rgb = color.type === 'hsl' || color.type === 'hsla' ? decomposeColor(hslToRgb(color)).values : color.values;
	    rgb = rgb.map(val => {
	      if (color.type !== 'color') {
	        val /= 255; // normalized
	      }
	      return val <= 0.03928 ? val / 12.92 : ((val + 0.055) / 1.055) ** 2.4;
	    });

	    // Truncate at 3 digits
	    return Number((0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]).toFixed(3));
	  }

	  /**
	   * Calculates the contrast ratio between two colors.
	   *
	   * Formula: https://www.w3.org/TR/WCAG20-TECHS/G17.html#G17-tests
	   * @param {string} foreground - CSS color, i.e. one of: #nnn, #nnnnnn, rgb(), rgba(), hsl(), hsla()
	   * @param {string} background - CSS color, i.e. one of: #nnn, #nnnnnn, rgb(), rgba(), hsl(), hsla()
	   * @returns {number} A contrast ratio value in the range 0 - 21.
	   */
	  function getContrastRatio(foreground, background) {
	    const lumA = getLuminance(foreground);
	    const lumB = getLuminance(background);
	    return (Math.max(lumA, lumB) + 0.05) / (Math.min(lumA, lumB) + 0.05);
	  }

	  /**
	   * Sets the absolute transparency of a color.
	   * Any existing alpha values are overwritten.
	   * @param {string} color - CSS color, i.e. one of: #nnn, #nnnnnn, rgb(), rgba(), hsl(), hsla(), color()
	   * @param {number} value - value to set the alpha channel to in the range 0 - 1
	   * @returns {string} A CSS color string. Hex input values are returned as rgb
	   */
	  function alpha(color, value) {
	    color = decomposeColor(color);
	    value = clampWrapper(value);
	    if (color.type === 'rgb' || color.type === 'hsl') {
	      color.type += 'a';
	    }
	    if (color.type === 'color') {
	      color.values[3] = "/".concat(value);
	    } else {
	      color.values[3] = value;
	    }
	    return recomposeColor(color);
	  }
	  function private_safeAlpha(color, value, warning) {
	    try {
	      return alpha(color, value);
	    } catch (error) {
	      if (warning && "production" !== 'production') {
	        console.warn(warning);
	      }
	      return color;
	    }
	  }

	  /**
	   * Darkens a color.
	   * @param {string} color - CSS color, i.e. one of: #nnn, #nnnnnn, rgb(), rgba(), hsl(), hsla(), color()
	   * @param {number} coefficient - multiplier in the range 0 - 1
	   * @returns {string} A CSS color string. Hex input values are returned as rgb
	   */
	  function darken(color, coefficient) {
	    color = decomposeColor(color);
	    coefficient = clampWrapper(coefficient);
	    if (color.type.indexOf('hsl') !== -1) {
	      color.values[2] *= 1 - coefficient;
	    } else if (color.type.indexOf('rgb') !== -1 || color.type.indexOf('color') !== -1) {
	      for (let i = 0; i < 3; i += 1) {
	        color.values[i] *= 1 - coefficient;
	      }
	    }
	    return recomposeColor(color);
	  }
	  function private_safeDarken(color, coefficient, warning) {
	    try {
	      return darken(color, coefficient);
	    } catch (error) {
	      if (warning && "production" !== 'production') {
	        console.warn(warning);
	      }
	      return color;
	    }
	  }

	  /**
	   * Lightens a color.
	   * @param {string} color - CSS color, i.e. one of: #nnn, #nnnnnn, rgb(), rgba(), hsl(), hsla(), color()
	   * @param {number} coefficient - multiplier in the range 0 - 1
	   * @returns {string} A CSS color string. Hex input values are returned as rgb
	   */
	  function lighten(color, coefficient) {
	    color = decomposeColor(color);
	    coefficient = clampWrapper(coefficient);
	    if (color.type.indexOf('hsl') !== -1) {
	      color.values[2] += (100 - color.values[2]) * coefficient;
	    } else if (color.type.indexOf('rgb') !== -1) {
	      for (let i = 0; i < 3; i += 1) {
	        color.values[i] += (255 - color.values[i]) * coefficient;
	      }
	    } else if (color.type.indexOf('color') !== -1) {
	      for (let i = 0; i < 3; i += 1) {
	        color.values[i] += (1 - color.values[i]) * coefficient;
	      }
	    }
	    return recomposeColor(color);
	  }
	  function private_safeLighten(color, coefficient, warning) {
	    try {
	      return lighten(color, coefficient);
	    } catch (error) {
	      if (warning && "production" !== 'production') {
	        console.warn(warning);
	      }
	      return color;
	    }
	  }

	  /**
	   * Darken or lighten a color, depending on its luminance.
	   * Light colors are darkened, dark colors are lightened.
	   * @param {string} color - CSS color, i.e. one of: #nnn, #nnnnnn, rgb(), rgba(), hsl(), hsla(), color()
	   * @param {number} coefficient=0.15 - multiplier in the range 0 - 1
	   * @returns {string} A CSS color string. Hex input values are returned as rgb
	   */
	  function emphasize(color) {
	    let coefficient = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : 0.15;
	    return getLuminance(color) > 0.5 ? darken(color, coefficient) : lighten(color, coefficient);
	  }
	  function private_safeEmphasize(color, coefficient, warning) {
	    try {
	      return emphasize(color, coefficient);
	    } catch (error) {
	      if (warning && "production" !== 'production') {
	        console.warn(warning);
	      }
	      return color;
	    }
	  }

	  /**
	   * Blend a transparent overlay color with a background color, resulting in a single
	   * RGB color.
	   * @param {string} background - CSS color
	   * @param {string} overlay - CSS color
	   * @param {number} opacity - Opacity multiplier in the range 0 - 1
	   * @param {number} [gamma=1.0] - Gamma correction factor. For gamma-correct blending, 2.2 is usual.
	   */
	  function blend(background, overlay, opacity) {
	    let gamma = arguments.length > 3 && arguments[3] !== undefined ? arguments[3] : 1.0;
	    const blendChannel = (b, o) => Math.round((b ** (1 / gamma) * (1 - opacity) + o ** (1 / gamma) * opacity) ** gamma);
	    const backgroundColor = decomposeColor(background);
	    const overlayColor = decomposeColor(overlay);
	    const rgb = [blendChannel(backgroundColor.values[0], overlayColor.values[0]), blendChannel(backgroundColor.values[1], overlayColor.values[1]), blendChannel(backgroundColor.values[2], overlayColor.values[2])];
	    return recomposeColor({
	      type: 'rgb',
	      values: rgb
	    });
	  }
	});

	const _excluded$j = ["mode", "contrastThreshold", "tonalOffset"];
	const light = {
	  // The colors used to style the text.
	  text: {
	    // The most important text.
	    primary: 'rgba(0, 0, 0, 0.87)',
	    // Secondary text.
	    secondary: 'rgba(0, 0, 0, 0.6)',
	    // Disabled text have even lower visual prominence.
	    disabled: 'rgba(0, 0, 0, 0.38)'
	  },
	  // The color used to divide different elements.
	  divider: 'rgba(0, 0, 0, 0.12)',
	  // The background colors used to style the surfaces.
	  // Consistency between these values is important.
	  background: {
	    paper: common$1.white,
	    default: common$1.white
	  },
	  // The colors used to style the action elements.
	  action: {
	    // The color of an active action like an icon button.
	    active: 'rgba(0, 0, 0, 0.54)',
	    // The color of an hovered action.
	    hover: 'rgba(0, 0, 0, 0.04)',
	    hoverOpacity: 0.04,
	    // The color of a selected action.
	    selected: 'rgba(0, 0, 0, 0.08)',
	    selectedOpacity: 0.08,
	    // The color of a disabled action.
	    disabled: 'rgba(0, 0, 0, 0.26)',
	    // The background color of a disabled action.
	    disabledBackground: 'rgba(0, 0, 0, 0.12)',
	    disabledOpacity: 0.38,
	    focus: 'rgba(0, 0, 0, 0.12)',
	    focusOpacity: 0.12,
	    activatedOpacity: 0.12
	  }
	};
	const dark = {
	  text: {
	    primary: common$1.white,
	    secondary: 'rgba(255, 255, 255, 0.7)',
	    disabled: 'rgba(255, 255, 255, 0.5)',
	    icon: 'rgba(255, 255, 255, 0.5)'
	  },
	  divider: 'rgba(255, 255, 255, 0.12)',
	  background: {
	    paper: '#121212',
	    default: '#121212'
	  },
	  action: {
	    active: common$1.white,
	    hover: 'rgba(255, 255, 255, 0.08)',
	    hoverOpacity: 0.08,
	    selected: 'rgba(255, 255, 255, 0.16)',
	    selectedOpacity: 0.16,
	    disabled: 'rgba(255, 255, 255, 0.3)',
	    disabledBackground: 'rgba(255, 255, 255, 0.12)',
	    disabledOpacity: 0.38,
	    focus: 'rgba(255, 255, 255, 0.12)',
	    focusOpacity: 0.12,
	    activatedOpacity: 0.24
	  }
	};
	function addLightOrDark(intent, direction, shade, tonalOffset) {
	  const tonalOffsetLight = tonalOffset.light || tonalOffset;
	  const tonalOffsetDark = tonalOffset.dark || tonalOffset * 1.5;
	  if (!intent[direction]) {
	    if (intent.hasOwnProperty(shade)) {
	      intent[direction] = intent[shade];
	    } else if (direction === 'light') {
	      intent.light = colorManipulator.lighten(intent.main, tonalOffsetLight);
	    } else if (direction === 'dark') {
	      intent.dark = colorManipulator.darken(intent.main, tonalOffsetDark);
	    }
	  }
	}
	function getDefaultPrimary() {
	  let mode = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : 'light';
	  if (mode === 'dark') {
	    return {
	      main: blue$1[200],
	      light: blue$1[50],
	      dark: blue$1[400]
	    };
	  }
	  return {
	    main: blue$1[700],
	    light: blue$1[400],
	    dark: blue$1[800]
	  };
	}
	function getDefaultSecondary() {
	  let mode = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : 'light';
	  if (mode === 'dark') {
	    return {
	      main: purple$1[200],
	      light: purple$1[50],
	      dark: purple$1[400]
	    };
	  }
	  return {
	    main: purple$1[500],
	    light: purple$1[300],
	    dark: purple$1[700]
	  };
	}
	function getDefaultError() {
	  let mode = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : 'light';
	  if (mode === 'dark') {
	    return {
	      main: red$1[500],
	      light: red$1[300],
	      dark: red$1[700]
	    };
	  }
	  return {
	    main: red$1[700],
	    light: red$1[400],
	    dark: red$1[800]
	  };
	}
	function getDefaultInfo() {
	  let mode = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : 'light';
	  if (mode === 'dark') {
	    return {
	      main: lightBlue$1[400],
	      light: lightBlue$1[300],
	      dark: lightBlue$1[700]
	    };
	  }
	  return {
	    main: lightBlue$1[700],
	    light: lightBlue$1[500],
	    dark: lightBlue$1[900]
	  };
	}
	function getDefaultSuccess() {
	  let mode = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : 'light';
	  if (mode === 'dark') {
	    return {
	      main: green$1[400],
	      light: green$1[300],
	      dark: green$1[700]
	    };
	  }
	  return {
	    main: green$1[800],
	    light: green$1[500],
	    dark: green$1[900]
	  };
	}
	function getDefaultWarning() {
	  let mode = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : 'light';
	  if (mode === 'dark') {
	    return {
	      main: orange$1[400],
	      light: orange$1[300],
	      dark: orange$1[700]
	    };
	  }
	  return {
	    main: '#ed6c02',
	    // closest to orange[800] that pass 3:1.
	    light: orange$1[500],
	    dark: orange$1[900]
	  };
	}
	function createPalette(palette) {
	  const {
	      mode = 'light',
	      contrastThreshold = 3,
	      tonalOffset = 0.2
	    } = palette,
	    other = _objectWithoutPropertiesLoose$1(palette, _excluded$j);
	  const primary = palette.primary || getDefaultPrimary(mode);
	  const secondary = palette.secondary || getDefaultSecondary(mode);
	  const error = palette.error || getDefaultError(mode);
	  const info = palette.info || getDefaultInfo(mode);
	  const success = palette.success || getDefaultSuccess(mode);
	  const warning = palette.warning || getDefaultWarning(mode);

	  // Use the same logic as
	  // Bootstrap: https://github.com/twbs/bootstrap/blob/1d6e3710dd447de1a200f29e8fa521f8a0908f70/scss/_functions.scss#L59
	  // and material-components-web https://github.com/material-components/material-components-web/blob/ac46b8863c4dab9fc22c4c662dc6bd1b65dd652f/packages/mdc-theme/_functions.scss#L54
	  function getContrastText(background) {
	    const contrastText = colorManipulator.getContrastRatio(background, dark.text.primary) >= contrastThreshold ? dark.text.primary : light.text.primary;
	    return contrastText;
	  }
	  const augmentColor = _ref => {
	    let {
	      color,
	      name,
	      mainShade = 500,
	      lightShade = 300,
	      darkShade = 700
	    } = _ref;
	    color = _extends$1({}, color);
	    if (!color.main && color[mainShade]) {
	      color.main = color[mainShade];
	    }
	    if (!color.hasOwnProperty('main')) {
	      throw new Error(formatMuiErrorMessage$1(11, name ? " (".concat(name, ")") : '', mainShade));
	    }
	    if (typeof color.main !== 'string') {
	      throw new Error(formatMuiErrorMessage$1(12, name ? " (".concat(name, ")") : '', JSON.stringify(color.main)));
	    }
	    addLightOrDark(color, 'light', lightShade, tonalOffset);
	    addLightOrDark(color, 'dark', darkShade, tonalOffset);
	    if (!color.contrastText) {
	      color.contrastText = getContrastText(color.main);
	    }
	    return color;
	  };
	  const modes = {
	    dark,
	    light
	  };
	  const paletteOutput = deepmerge$1(_extends$1({
	    // A collection of common colors.
	    common: _extends$1({}, common$1),
	    // prevent mutable object.
	    // The palette mode, can be light or dark.
	    mode,
	    // The colors used to represent primary interface elements for a user.
	    primary: augmentColor({
	      color: primary,
	      name: 'primary'
	    }),
	    // The colors used to represent secondary interface elements for a user.
	    secondary: augmentColor({
	      color: secondary,
	      name: 'secondary',
	      mainShade: 'A400',
	      lightShade: 'A200',
	      darkShade: 'A700'
	    }),
	    // The colors used to represent interface elements that the user should be made aware of.
	    error: augmentColor({
	      color: error,
	      name: 'error'
	    }),
	    // The colors used to represent potentially dangerous actions or important messages.
	    warning: augmentColor({
	      color: warning,
	      name: 'warning'
	    }),
	    // The colors used to present information to the user that is neutral and not necessarily important.
	    info: augmentColor({
	      color: info,
	      name: 'info'
	    }),
	    // The colors used to indicate the successful completion of an action that user triggered.
	    success: augmentColor({
	      color: success,
	      name: 'success'
	    }),
	    // The grey colors.
	    grey: grey$2,
	    // Used by `getContrastText()` to maximize the contrast between
	    // the background and the text.
	    contrastThreshold,
	    // Takes a background color and returns the text color that maximizes the contrast.
	    getContrastText,
	    // Generate a rich color object.
	    augmentColor,
	    // Used by the functions below to shift a color's luminance by approximately
	    // two indexes within its tonal palette.
	    // E.g., shift from Red 500 to Red 300 or Red 700.
	    tonalOffset
	  }, modes[mode]), other);
	  return paletteOutput;
	}

	const _excluded$i = ["fontFamily", "fontSize", "fontWeightLight", "fontWeightRegular", "fontWeightMedium", "fontWeightBold", "htmlFontSize", "allVariants", "pxToRem"];
	function round(value) {
	  return Math.round(value * 1e5) / 1e5;
	}
	const caseAllCaps = {
	  textTransform: 'uppercase'
	};
	const defaultFontFamily = '"Roboto", "Helvetica", "Arial", sans-serif';

	/**
	 * @see @link{https://m2.material.io/design/typography/the-type-system.html}
	 * @see @link{https://m2.material.io/design/typography/understanding-typography.html}
	 */
	function createTypography(palette, typography) {
	  const _ref = typeof typography === 'function' ? typography(palette) : typography,
	    {
	      fontFamily = defaultFontFamily,
	      // The default font size of the Material Specification.
	      fontSize = 14,
	      // px
	      fontWeightLight = 300,
	      fontWeightRegular = 400,
	      fontWeightMedium = 500,
	      fontWeightBold = 700,
	      // Tell MUI what's the font-size on the html element.
	      // 16px is the default font-size used by browsers.
	      htmlFontSize = 16,
	      // Apply the CSS properties to all the variants.
	      allVariants,
	      pxToRem: pxToRem2
	    } = _ref,
	    other = _objectWithoutPropertiesLoose$1(_ref, _excluded$i);
	  const coef = fontSize / 14;
	  const pxToRem = pxToRem2 || (size => "".concat(size / htmlFontSize * coef, "rem"));
	  const buildVariant = (fontWeight, size, lineHeight, letterSpacing, casing) => _extends$1({
	    fontFamily,
	    fontWeight,
	    fontSize: pxToRem(size),
	    // Unitless following https://meyerweb.com/eric/thoughts/2006/02/08/unitless-line-heights/
	    lineHeight
	  }, fontFamily === defaultFontFamily ? {
	    letterSpacing: "".concat(round(letterSpacing / size), "em")
	  } : {}, casing, allVariants);
	  const variants = {
	    h1: buildVariant(fontWeightLight, 96, 1.167, -1.5),
	    h2: buildVariant(fontWeightLight, 60, 1.2, -0.5),
	    h3: buildVariant(fontWeightRegular, 48, 1.167, 0),
	    h4: buildVariant(fontWeightRegular, 34, 1.235, 0.25),
	    h5: buildVariant(fontWeightRegular, 24, 1.334, 0),
	    h6: buildVariant(fontWeightMedium, 20, 1.6, 0.15),
	    subtitle1: buildVariant(fontWeightRegular, 16, 1.75, 0.15),
	    subtitle2: buildVariant(fontWeightMedium, 14, 1.57, 0.1),
	    body1: buildVariant(fontWeightRegular, 16, 1.5, 0.15),
	    body2: buildVariant(fontWeightRegular, 14, 1.43, 0.15),
	    button: buildVariant(fontWeightMedium, 14, 1.75, 0.4, caseAllCaps),
	    caption: buildVariant(fontWeightRegular, 12, 1.66, 0.4),
	    overline: buildVariant(fontWeightRegular, 12, 2.66, 1, caseAllCaps),
	    // TODO v6: Remove handling of 'inherit' variant from the theme as it is already handled in Material UI's Typography component. Also, remember to remove the associated types.
	    inherit: {
	      fontFamily: 'inherit',
	      fontWeight: 'inherit',
	      fontSize: 'inherit',
	      lineHeight: 'inherit',
	      letterSpacing: 'inherit'
	    }
	  };
	  return deepmerge$1(_extends$1({
	    htmlFontSize,
	    pxToRem,
	    fontFamily,
	    fontSize,
	    fontWeightLight,
	    fontWeightRegular,
	    fontWeightMedium,
	    fontWeightBold
	  }, variants), other, {
	    clone: false // No need to clone deep
	  });
	}

	const shadowKeyUmbraOpacity = 0.2;
	const shadowKeyPenumbraOpacity = 0.14;
	const shadowAmbientShadowOpacity = 0.12;
	function createShadow() {
	  return ["".concat(arguments.length <= 0 ? undefined : arguments[0], "px ").concat(arguments.length <= 1 ? undefined : arguments[1], "px ").concat(arguments.length <= 2 ? undefined : arguments[2], "px ").concat(arguments.length <= 3 ? undefined : arguments[3], "px rgba(0,0,0,").concat(shadowKeyUmbraOpacity, ")"), "".concat(arguments.length <= 4 ? undefined : arguments[4], "px ").concat(arguments.length <= 5 ? undefined : arguments[5], "px ").concat(arguments.length <= 6 ? undefined : arguments[6], "px ").concat(arguments.length <= 7 ? undefined : arguments[7], "px rgba(0,0,0,").concat(shadowKeyPenumbraOpacity, ")"), "".concat(arguments.length <= 8 ? undefined : arguments[8], "px ").concat(arguments.length <= 9 ? undefined : arguments[9], "px ").concat(arguments.length <= 10 ? undefined : arguments[10], "px ").concat(arguments.length <= 11 ? undefined : arguments[11], "px rgba(0,0,0,").concat(shadowAmbientShadowOpacity, ")")].join(',');
	}

	// Values from https://github.com/material-components/material-components-web/blob/be8747f94574669cb5e7add1a7c54fa41a89cec7/packages/mdc-elevation/_variables.scss
	const shadows = ['none', createShadow(0, 2, 1, -1, 0, 1, 1, 0, 0, 1, 3, 0), createShadow(0, 3, 1, -2, 0, 2, 2, 0, 0, 1, 5, 0), createShadow(0, 3, 3, -2, 0, 3, 4, 0, 0, 1, 8, 0), createShadow(0, 2, 4, -1, 0, 4, 5, 0, 0, 1, 10, 0), createShadow(0, 3, 5, -1, 0, 5, 8, 0, 0, 1, 14, 0), createShadow(0, 3, 5, -1, 0, 6, 10, 0, 0, 1, 18, 0), createShadow(0, 4, 5, -2, 0, 7, 10, 1, 0, 2, 16, 1), createShadow(0, 5, 5, -3, 0, 8, 10, 1, 0, 3, 14, 2), createShadow(0, 5, 6, -3, 0, 9, 12, 1, 0, 3, 16, 2), createShadow(0, 6, 6, -3, 0, 10, 14, 1, 0, 4, 18, 3), createShadow(0, 6, 7, -4, 0, 11, 15, 1, 0, 4, 20, 3), createShadow(0, 7, 8, -4, 0, 12, 17, 2, 0, 5, 22, 4), createShadow(0, 7, 8, -4, 0, 13, 19, 2, 0, 5, 24, 4), createShadow(0, 7, 9, -4, 0, 14, 21, 2, 0, 5, 26, 4), createShadow(0, 8, 9, -5, 0, 15, 22, 2, 0, 6, 28, 5), createShadow(0, 8, 10, -5, 0, 16, 24, 2, 0, 6, 30, 5), createShadow(0, 8, 11, -5, 0, 17, 26, 2, 0, 6, 32, 5), createShadow(0, 9, 11, -5, 0, 18, 28, 2, 0, 7, 34, 6), createShadow(0, 9, 12, -6, 0, 19, 29, 2, 0, 7, 36, 6), createShadow(0, 10, 13, -6, 0, 20, 31, 3, 0, 8, 38, 7), createShadow(0, 10, 13, -6, 0, 21, 33, 3, 0, 8, 40, 7), createShadow(0, 10, 14, -6, 0, 22, 35, 3, 0, 8, 42, 7), createShadow(0, 11, 14, -7, 0, 23, 36, 3, 0, 9, 44, 8), createShadow(0, 11, 15, -7, 0, 24, 38, 3, 0, 9, 46, 8)];
	var shadows$1 = shadows;

	const _excluded$h = ["duration", "easing", "delay"];
	// Follow https://material.google.com/motion/duration-easing.html#duration-easing-natural-easing-curves
	// to learn the context in which each easing should be used.
	const easing = {
	  // This is the most common easing curve.
	  easeInOut: 'cubic-bezier(0.4, 0, 0.2, 1)',
	  // Objects enter the screen at full velocity from off-screen and
	  // slowly decelerate to a resting point.
	  easeOut: 'cubic-bezier(0.0, 0, 0.2, 1)',
	  // Objects leave the screen at full velocity. They do not decelerate when off-screen.
	  easeIn: 'cubic-bezier(0.4, 0, 1, 1)',
	  // The sharp curve is used by objects that may return to the screen at any time.
	  sharp: 'cubic-bezier(0.4, 0, 0.6, 1)'
	};

	// Follow https://m2.material.io/guidelines/motion/duration-easing.html#duration-easing-common-durations
	// to learn when use what timing
	const duration = {
	  shortest: 150,
	  shorter: 200,
	  short: 250,
	  // most basic recommended timing
	  standard: 300,
	  // this is to be used in complex animations
	  complex: 375,
	  // recommended when something is entering screen
	  enteringScreen: 225,
	  // recommended when something is leaving screen
	  leavingScreen: 195
	};
	function formatMs(milliseconds) {
	  return "".concat(Math.round(milliseconds), "ms");
	}
	function getAutoHeightDuration(height) {
	  if (!height) {
	    return 0;
	  }
	  const constant = height / 36;

	  // https://www.wolframalpha.com/input/?i=(4+%2B+15+*+(x+%2F+36+)+**+0.25+%2B+(x+%2F+36)+%2F+5)+*+10
	  return Math.round((4 + 15 * constant ** 0.25 + constant / 5) * 10);
	}
	function createTransitions(inputTransitions) {
	  const mergedEasing = _extends$1({}, easing, inputTransitions.easing);
	  const mergedDuration = _extends$1({}, duration, inputTransitions.duration);
	  const create = function () {
	    let props = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : ['all'];
	    let options = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : {};
	    const {
	        duration: durationOption = mergedDuration.standard,
	        easing: easingOption = mergedEasing.easeInOut,
	        delay = 0
	      } = options;
	      _objectWithoutPropertiesLoose$1(options, _excluded$h);
	    return (Array.isArray(props) ? props : [props]).map(animatedProp => "".concat(animatedProp, " ").concat(typeof durationOption === 'string' ? durationOption : formatMs(durationOption), " ").concat(easingOption, " ").concat(typeof delay === 'string' ? delay : formatMs(delay))).join(',');
	  };
	  return _extends$1({
	    getAutoHeightDuration,
	    create
	  }, inputTransitions, {
	    easing: mergedEasing,
	    duration: mergedDuration
	  });
	}

	// We need to centralize the zIndex definitions as they work
	// like global values in the browser.
	const zIndex = {
	  mobileStepper: 1000,
	  fab: 1050,
	  speedDial: 1050,
	  appBar: 1100,
	  drawer: 1200,
	  modal: 1300,
	  snackbar: 1400,
	  tooltip: 1500
	};
	var zIndex$1 = zIndex;

	const _excluded$g = ["breakpoints", "mixins", "spacing", "palette", "transitions", "typography", "shape"];
	function createTheme() {
	  let options = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : {};
	  const {
	      mixins: mixinsInput = {},
	      palette: paletteInput = {},
	      transitions: transitionsInput = {},
	      typography: typographyInput = {}
	    } = options,
	    other = _objectWithoutPropertiesLoose$1(options, _excluded$g);
	  if (options.vars &&
	  // The error should throw only for the root theme creation because user is not allowed to use a custom node `vars`.
	  // `generateCssVars` is the closest identifier for checking that the `options` is a result of `extendTheme` with CSS variables so that user can create new theme for nested ThemeProvider.
	  options.generateCssVars === undefined) {
	    throw new Error(formatMuiErrorMessage$1(18));
	  }
	  const palette = createPalette(paletteInput);
	  const systemTheme = createTheme$2(options);
	  let muiTheme = deepmerge$1(systemTheme, {
	    mixins: createMixins(systemTheme.breakpoints, mixinsInput),
	    palette,
	    // Don't use [...shadows] until you've verified its transpiled code is not invoking the iterator protocol.
	    shadows: shadows$1.slice(),
	    typography: createTypography(palette, typographyInput),
	    transitions: createTransitions(transitionsInput),
	    zIndex: _extends$1({}, zIndex$1)
	  });
	  muiTheme = deepmerge$1(muiTheme, other);
	  for (var _len = arguments.length, args = new Array(_len > 1 ? _len - 1 : 0), _key = 1; _key < _len; _key++) {
	    args[_key - 1] = arguments[_key];
	  }
	  muiTheme = args.reduce((acc, argument) => deepmerge$1(acc, argument), muiTheme);
	  muiTheme.unstable_sxConfig = _extends$1({}, defaultSxConfig$1, other == null ? void 0 : other.unstable_sxConfig);
	  muiTheme.unstable_sx = function sx(props) {
	    return styleFunctionSx$2({
	      sx: props,
	      theme: this
	    });
	  };
	  return muiTheme;
	}

	const defaultTheme$1 = createTheme();
	var defaultTheme$2 = defaultTheme$1;

	function useTheme() {
	  const theme = useTheme$2(defaultTheme$2);
	  return theme[THEME_ID] || theme;
	}

	var objectWithoutPropertiesLoose = createCommonjsModule(function (module) {
	  function _objectWithoutPropertiesLoose(r, e) {
	    if (null == r) return {};
	    var t = {};
	    for (var n in r) if ({}.hasOwnProperty.call(r, n)) {
	      if (-1 !== e.indexOf(n)) continue;
	      t[n] = r[n];
	    }
	    return t;
	  }
	  module.exports = _objectWithoutPropertiesLoose, module.exports.__esModule = true, module.exports["default"] = module.exports;
	});

	var _styledEngine = /*@__PURE__*/getAugmentedNamespace(styledEngine);

	var _deepmerge = /*@__PURE__*/getAugmentedNamespace(deepmerge);

	var require$$3 = /*@__PURE__*/getAugmentedNamespace(capitalize);

	var require$$4 = /*@__PURE__*/getAugmentedNamespace(getDisplayName);

	var require$$5 = /*@__PURE__*/getAugmentedNamespace(createTheme$1);

	var require$$6 = /*@__PURE__*/getAugmentedNamespace(styleFunctionSx);

	var createStyled_1 = createCommonjsModule(function (module, exports) {

	  Object.defineProperty(exports, "__esModule", {
	    value: true
	  });
	  exports.default = createStyled;
	  exports.shouldForwardProp = shouldForwardProp;
	  exports.systemDefaultTheme = void 0;
	  var _extends2 = interopRequireDefault(_extends_1);
	  var _objectWithoutPropertiesLoose2 = interopRequireDefault(objectWithoutPropertiesLoose);
	  var _styledEngine$1 = _interopRequireWildcard(_styledEngine);
	  interopRequireDefault(require$$3);
	  interopRequireDefault(require$$4);
	  var _createTheme = interopRequireDefault(require$$5);
	  var _styleFunctionSx = interopRequireDefault(require$$6);
	  const _excluded = ["ownerState"],
	    _excluded2 = ["variants"],
	    _excluded3 = ["name", "slot", "skipVariantsResolver", "skipSx", "overridesResolver"];
	  /* eslint-disable no-underscore-dangle */
	  function _getRequireWildcardCache(e) {
	    if ("function" != typeof WeakMap) return null;
	    var r = new WeakMap(),
	      t = new WeakMap();
	    return (_getRequireWildcardCache = function (e) {
	      return e ? t : r;
	    })(e);
	  }
	  function _interopRequireWildcard(e, r) {
	    if (!r && e && e.__esModule) return e;
	    if (null === e || "object" != typeof e && "function" != typeof e) return {
	      default: e
	    };
	    var t = _getRequireWildcardCache(r);
	    if (t && t.has(e)) return t.get(e);
	    var n = {
	        __proto__: null
	      },
	      a = Object.defineProperty && Object.getOwnPropertyDescriptor;
	    for (var u in e) if ("default" !== u && Object.prototype.hasOwnProperty.call(e, u)) {
	      var i = a ? Object.getOwnPropertyDescriptor(e, u) : null;
	      i && (i.get || i.set) ? Object.defineProperty(n, u, i) : n[u] = e[u];
	    }
	    return n.default = e, t && t.set(e, n), n;
	  }
	  function isEmpty(obj) {
	    return Object.keys(obj).length === 0;
	  }

	  // https://github.com/emotion-js/emotion/blob/26ded6109fcd8ca9875cc2ce4564fee678a3f3c5/packages/styled/src/utils.js#L40
	  function isStringTag(tag) {
	    return typeof tag === 'string' &&
	    // 96 is one less than the char code
	    // for "a" so this is checking that
	    // it's a lowercase character
	    tag.charCodeAt(0) > 96;
	  }

	  // Update /system/styled/#api in case if this changes
	  function shouldForwardProp(prop) {
	    return prop !== 'ownerState' && prop !== 'theme' && prop !== 'sx' && prop !== 'as';
	  }
	  function shallowLayer(serialized, layerName) {
	    if (layerName && serialized && typeof serialized === 'object' && serialized.styles && !serialized.styles.startsWith('@layer') // only add the layer if it is not already there.
	    ) {
	      serialized.styles = "@layer ".concat(layerName, "{").concat(String(serialized.styles), "}");
	    }
	    return serialized;
	  }
	  const systemDefaultTheme = exports.systemDefaultTheme = (0, _createTheme.default)();
	  const lowercaseFirstLetter = string => {
	    if (!string) {
	      return string;
	    }
	    return string.charAt(0).toLowerCase() + string.slice(1);
	  };
	  function resolveTheme(_ref2) {
	    let {
	      defaultTheme,
	      theme,
	      themeId
	    } = _ref2;
	    return isEmpty(theme) ? defaultTheme : theme[themeId] || theme;
	  }
	  function defaultOverridesResolver(slot) {
	    if (!slot) {
	      return null;
	    }
	    return (props, styles) => styles[slot];
	  }
	  function processStyleArg(callableStyle, _ref, layerName) {
	    let {
	        ownerState
	      } = _ref,
	      props = (0, _objectWithoutPropertiesLoose2.default)(_ref, _excluded);
	    const resolvedStylesArg = typeof callableStyle === 'function' ? callableStyle((0, _extends2.default)({
	      ownerState
	    }, props)) : callableStyle;
	    if (Array.isArray(resolvedStylesArg)) {
	      return resolvedStylesArg.flatMap(resolvedStyle => processStyleArg(resolvedStyle, (0, _extends2.default)({
	        ownerState
	      }, props), layerName));
	    }
	    if (!!resolvedStylesArg && typeof resolvedStylesArg === 'object' && Array.isArray(resolvedStylesArg.variants)) {
	      const {
	          variants = []
	        } = resolvedStylesArg,
	        otherStyles = (0, _objectWithoutPropertiesLoose2.default)(resolvedStylesArg, _excluded2);
	      let result = otherStyles;
	      variants.forEach(variant => {
	        let isMatch = true;
	        if (typeof variant.props === 'function') {
	          isMatch = variant.props((0, _extends2.default)({
	            ownerState
	          }, props, ownerState));
	        } else {
	          Object.keys(variant.props).forEach(key => {
	            if ((ownerState == null ? void 0 : ownerState[key]) !== variant.props[key] && props[key] !== variant.props[key]) {
	              isMatch = false;
	            }
	          });
	        }
	        if (isMatch) {
	          if (!Array.isArray(result)) {
	            result = [result];
	          }
	          const variantStyle = typeof variant.style === 'function' ? variant.style((0, _extends2.default)({
	            ownerState
	          }, props, ownerState)) : variant.style;
	          result.push(layerName ? shallowLayer((0, _styledEngine$1.internal_serializeStyles)(variantStyle), layerName) : variantStyle);
	        }
	      });
	      return result;
	    }
	    return layerName ? shallowLayer((0, _styledEngine$1.internal_serializeStyles)(resolvedStylesArg), layerName) : resolvedStylesArg;
	  }
	  function createStyled() {
	    let input = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : {};
	    const {
	      themeId,
	      defaultTheme = systemDefaultTheme,
	      rootShouldForwardProp = shouldForwardProp,
	      slotShouldForwardProp = shouldForwardProp
	    } = input;
	    const systemSx = props => {
	      return (0, _styleFunctionSx.default)((0, _extends2.default)({}, props, {
	        theme: resolveTheme((0, _extends2.default)({}, props, {
	          defaultTheme,
	          themeId
	        }))
	      }));
	    };
	    systemSx.__mui_systemSx = true;
	    return function (tag) {
	      let inputOptions = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : {};
	      // Filter out the `sx` style function from the previous styled component to prevent unnecessary styles generated by the composite components.
	      (0, _styledEngine$1.internal_processStyles)(tag, styles => styles.filter(style => !(style != null && style.__mui_systemSx)));
	      const {
	          name: componentName,
	          slot: componentSlot,
	          skipVariantsResolver: inputSkipVariantsResolver,
	          skipSx: inputSkipSx,
	          // TODO v6: remove `lowercaseFirstLetter()` in the next major release
	          // For more details: https://github.com/mui/material-ui/pull/37908
	          overridesResolver = defaultOverridesResolver(lowercaseFirstLetter(componentSlot))
	        } = inputOptions,
	        options = (0, _objectWithoutPropertiesLoose2.default)(inputOptions, _excluded3);
	      const layerName = componentName && componentName.startsWith('Mui') || !!componentSlot ? 'components' : 'custom';

	      // if skipVariantsResolver option is defined, take the value, otherwise, true for root and false for other slots.
	      const skipVariantsResolver = inputSkipVariantsResolver !== undefined ? inputSkipVariantsResolver :
	      // TODO v6: remove `Root` in the next major release
	      // For more details: https://github.com/mui/material-ui/pull/37908
	      componentSlot && componentSlot !== 'Root' && componentSlot !== 'root' || false;
	      const skipSx = inputSkipSx || false;
	      let label;
	      let shouldForwardPropOption = shouldForwardProp;

	      // TODO v6: remove `Root` in the next major release
	      // For more details: https://github.com/mui/material-ui/pull/37908
	      if (componentSlot === 'Root' || componentSlot === 'root') {
	        shouldForwardPropOption = rootShouldForwardProp;
	      } else if (componentSlot) {
	        // any other slot specified
	        shouldForwardPropOption = slotShouldForwardProp;
	      } else if (isStringTag(tag)) {
	        // for string (html) tag, preserve the behavior in emotion & styled-components.
	        shouldForwardPropOption = undefined;
	      }
	      const defaultStyledResolver = (0, _styledEngine$1.default)(tag, (0, _extends2.default)({
	        shouldForwardProp: shouldForwardPropOption,
	        label
	      }, options));
	      const transformStyleArg = stylesArg => {
	        // On the server Emotion doesn't use React.forwardRef for creating components, so the created
	        // component stays as a function. This condition makes sure that we do not interpolate functions
	        // which are basically components used as a selectors.
	        if (typeof stylesArg === 'function' && stylesArg.__emotion_real !== stylesArg || (0, _deepmerge.isPlainObject)(stylesArg)) {
	          return props => {
	            const theme = resolveTheme({
	              theme: props.theme,
	              defaultTheme,
	              themeId
	            });
	            return processStyleArg(stylesArg, (0, _extends2.default)({}, props, {
	              theme
	            }), theme.modularCssLayers ? layerName : undefined);
	          };
	        }
	        return stylesArg;
	      };
	      const muiStyledResolver = function (styleArg) {
	        let transformedStyleArg = transformStyleArg(styleArg);
	        for (var _len = arguments.length, expressions = new Array(_len > 1 ? _len - 1 : 0), _key = 1; _key < _len; _key++) {
	          expressions[_key - 1] = arguments[_key];
	        }
	        const expressionsWithDefaultTheme = expressions ? expressions.map(transformStyleArg) : [];
	        if (componentName && overridesResolver) {
	          expressionsWithDefaultTheme.push(props => {
	            const theme = resolveTheme((0, _extends2.default)({}, props, {
	              defaultTheme,
	              themeId
	            }));
	            if (!theme.components || !theme.components[componentName] || !theme.components[componentName].styleOverrides) {
	              return null;
	            }
	            const styleOverrides = theme.components[componentName].styleOverrides;
	            const resolvedStyleOverrides = {};
	            // TODO: v7 remove iteration and use `resolveStyleArg(styleOverrides[slot])` directly
	            Object.entries(styleOverrides).forEach(_ref3 => {
	              let [slotKey, slotStyle] = _ref3;
	              resolvedStyleOverrides[slotKey] = processStyleArg(slotStyle, (0, _extends2.default)({}, props, {
	                theme
	              }), theme.modularCssLayers ? 'theme' : undefined);
	            });
	            return overridesResolver(props, resolvedStyleOverrides);
	          });
	        }
	        if (componentName && !skipVariantsResolver) {
	          expressionsWithDefaultTheme.push(props => {
	            var _theme$components;
	            const theme = resolveTheme((0, _extends2.default)({}, props, {
	              defaultTheme,
	              themeId
	            }));
	            const themeVariants = theme == null || (_theme$components = theme.components) == null || (_theme$components = _theme$components[componentName]) == null ? void 0 : _theme$components.variants;
	            return processStyleArg({
	              variants: themeVariants
	            }, (0, _extends2.default)({}, props, {
	              theme
	            }), theme.modularCssLayers ? 'theme' : undefined);
	          });
	        }
	        if (!skipSx) {
	          expressionsWithDefaultTheme.push(systemSx);
	        }
	        const numOfCustomFnsApplied = expressionsWithDefaultTheme.length - expressions.length;
	        if (Array.isArray(styleArg) && numOfCustomFnsApplied > 0) {
	          const placeholders = new Array(numOfCustomFnsApplied).fill('');
	          // If the type is array, than we need to add placeholders in the template for the overrides, variants and the sx styles.
	          transformedStyleArg = [...styleArg, ...placeholders];
	          transformedStyleArg.raw = [...styleArg.raw, ...placeholders];
	        }
	        const Component = defaultStyledResolver(transformedStyleArg, ...expressionsWithDefaultTheme);
	        if (tag.muiName) {
	          Component.muiName = tag.muiName;
	        }
	        return Component;
	      };
	      if (defaultStyledResolver.withConfig) {
	        muiStyledResolver.withConfig = defaultStyledResolver.withConfig;
	      }
	      return muiStyledResolver;
	    };
	  }
	});
	var createStyled = /*@__PURE__*/getDefaultExportFromCjs(createStyled_1);

	// copied from @mui/system/createStyled
	function slotShouldForwardProp(prop) {
	  return prop !== 'ownerState' && prop !== 'theme' && prop !== 'sx' && prop !== 'as';
	}

	const rootShouldForwardProp = prop => slotShouldForwardProp(prop) && prop !== 'classes';
	var rootShouldForwardProp$1 = rootShouldForwardProp;

	const styled = createStyled({
	  themeId: THEME_ID,
	  defaultTheme: defaultTheme$2,
	  rootShouldForwardProp: rootShouldForwardProp$1
	});
	var styled$1 = styled;

	const _excluded$f = ["theme"];
	function ThemeProvider(_ref) {
	  let {
	      theme: themeInput
	    } = _ref,
	    props = _objectWithoutPropertiesLoose$1(_ref, _excluded$f);
	  const scopedTheme = themeInput[THEME_ID];
	  let finalTheme = scopedTheme || themeInput;
	  if (typeof themeInput !== 'function') {
	    if (scopedTheme && !scopedTheme.vars) {
	      finalTheme = _extends$1({}, scopedTheme, {
	        vars: null
	      });
	    } else if (themeInput && !themeInput.vars) {
	      finalTheme = _extends$1({}, themeInput, {
	        vars: null
	      });
	    }
	  }
	  return /*#__PURE__*/jsxRuntime.jsx(ThemeProvider$1, _extends$1({}, props, {
	    themeId: scopedTheme ? THEME_ID : undefined,
	    theme: finalTheme
	  }));
	}

	// Inspired by https://github.com/material-components/material-components-ios/blob/bca36107405594d5b7b16265a5b0ed698f85a5ee/components/Elevation/src/UIColor%2BMaterialElevation.m#L61
	const getOverlayAlpha = elevation => {
	  let alphaValue;
	  if (elevation < 1) {
	    alphaValue = 5.11916 * elevation ** 2;
	  } else {
	    alphaValue = 4.5 * Math.log(elevation + 1) + 2;
	  }
	  return (alphaValue / 100).toFixed(2);
	};
	var getOverlayAlpha$1 = getOverlayAlpha;

	function useDefaultProps(params) {
	  return useDefaultProps$1(params);
	}

	function getSvgIconUtilityClass(slot) {
	  return generateUtilityClass('MuiSvgIcon', slot);
	}
	generateUtilityClasses('MuiSvgIcon', ['root', 'colorPrimary', 'colorSecondary', 'colorAction', 'colorError', 'colorDisabled', 'fontSizeInherit', 'fontSizeSmall', 'fontSizeMedium', 'fontSizeLarge']);

	const _excluded$e = ["children", "className", "color", "component", "fontSize", "htmlColor", "inheritViewBox", "titleAccess", "viewBox"];
	const useUtilityClasses$b = ownerState => {
	  const {
	    color,
	    fontSize,
	    classes
	  } = ownerState;
	  const slots = {
	    root: ['root', color !== 'inherit' && "color".concat(capitalize$1(color)), "fontSize".concat(capitalize$1(fontSize))]
	  };
	  return composeClasses(slots, getSvgIconUtilityClass, classes);
	};
	const SvgIconRoot = styled$1('svg', {
	  name: 'MuiSvgIcon',
	  slot: 'Root',
	  overridesResolver: (props, styles) => {
	    const {
	      ownerState
	    } = props;
	    return [styles.root, ownerState.color !== 'inherit' && styles["color".concat(capitalize$1(ownerState.color))], styles["fontSize".concat(capitalize$1(ownerState.fontSize))]];
	  }
	})(_ref => {
	  let {
	    theme,
	    ownerState
	  } = _ref;
	  var _theme$transitions, _theme$transitions$cr, _theme$transitions2, _theme$typography, _theme$typography$pxT, _theme$typography2, _theme$typography2$px, _theme$typography3, _theme$typography3$px, _palette$ownerState$c, _palette, _palette2, _palette3;
	  return {
	    userSelect: 'none',
	    width: '1em',
	    height: '1em',
	    display: 'inline-block',
	    // the <svg> will define the property that has `currentColor`
	    // for example heroicons uses fill="none" and stroke="currentColor"
	    fill: ownerState.hasSvgAsChild ? undefined : 'currentColor',
	    flexShrink: 0,
	    transition: (_theme$transitions = theme.transitions) == null || (_theme$transitions$cr = _theme$transitions.create) == null ? void 0 : _theme$transitions$cr.call(_theme$transitions, 'fill', {
	      duration: (_theme$transitions2 = theme.transitions) == null || (_theme$transitions2 = _theme$transitions2.duration) == null ? void 0 : _theme$transitions2.shorter
	    }),
	    fontSize: {
	      inherit: 'inherit',
	      small: ((_theme$typography = theme.typography) == null || (_theme$typography$pxT = _theme$typography.pxToRem) == null ? void 0 : _theme$typography$pxT.call(_theme$typography, 20)) || '1.25rem',
	      medium: ((_theme$typography2 = theme.typography) == null || (_theme$typography2$px = _theme$typography2.pxToRem) == null ? void 0 : _theme$typography2$px.call(_theme$typography2, 24)) || '1.5rem',
	      large: ((_theme$typography3 = theme.typography) == null || (_theme$typography3$px = _theme$typography3.pxToRem) == null ? void 0 : _theme$typography3$px.call(_theme$typography3, 35)) || '2.1875rem'
	    }[ownerState.fontSize],
	    // TODO v5 deprecate, v6 remove for sx
	    color: (_palette$ownerState$c = (_palette = (theme.vars || theme).palette) == null || (_palette = _palette[ownerState.color]) == null ? void 0 : _palette.main) != null ? _palette$ownerState$c : {
	      action: (_palette2 = (theme.vars || theme).palette) == null || (_palette2 = _palette2.action) == null ? void 0 : _palette2.active,
	      disabled: (_palette3 = (theme.vars || theme).palette) == null || (_palette3 = _palette3.action) == null ? void 0 : _palette3.disabled,
	      inherit: undefined
	    }[ownerState.color]
	  };
	});
	const SvgIcon = /*#__PURE__*/react.forwardRef(function SvgIcon(inProps, ref) {
	  const props = useDefaultProps({
	    props: inProps,
	    name: 'MuiSvgIcon'
	  });
	  const {
	      children,
	      className,
	      color = 'inherit',
	      component = 'svg',
	      fontSize = 'medium',
	      htmlColor,
	      inheritViewBox = false,
	      titleAccess,
	      viewBox = '0 0 24 24'
	    } = props,
	    other = _objectWithoutPropertiesLoose$1(props, _excluded$e);
	  const hasSvgAsChild = /*#__PURE__*/ /*#__PURE__*/react.isValidElement(children) && children.type === 'svg';
	  const ownerState = _extends$1({}, props, {
	    color,
	    component,
	    fontSize,
	    instanceFontSize: inProps.fontSize,
	    inheritViewBox,
	    viewBox,
	    hasSvgAsChild
	  });
	  const more = {};
	  if (!inheritViewBox) {
	    more.viewBox = viewBox;
	  }
	  const classes = useUtilityClasses$b(ownerState);
	  return /*#__PURE__*/jsxRuntime.jsxs(SvgIconRoot, _extends$1({
	    as: component,
	    className: clsx(classes.root, className),
	    focusable: "false",
	    color: htmlColor,
	    "aria-hidden": titleAccess ? undefined : true,
	    role: titleAccess ? 'img' : undefined,
	    ref: ref
	  }, more, other, hasSvgAsChild && children.props, {
	    ownerState: ownerState,
	    children: [hasSvgAsChild ? children.props.children : children, titleAccess ? /*#__PURE__*/jsxRuntime.jsx("title", {
	      children: titleAccess
	    }) : null]
	  }));
	});
	SvgIcon.muiName = 'SvgIcon';
	var SvgIcon$1 = SvgIcon;

	function createSvgIcon$1(path, displayName) {
	  function Component(props, ref) {
	    return /*#__PURE__*/jsxRuntime.jsx(SvgIcon$1, _extends$1({
	      "data-testid": "".concat(displayName, "Icon"),
	      ref: ref
	    }, props, {
	      children: path
	    }));
	  }
	  Component.muiName = SvgIcon$1.muiName;
	  return /*#__PURE__*/react.memo(/*#__PURE__*/react.forwardRef(Component));
	}

	// TODO: remove this export once ClassNameGenerator is stable
	// eslint-disable-next-line @typescript-eslint/naming-convention
	const unstable_ClassNameGenerator = {
	  configure: generator => {
	    ClassNameGenerator$1.configure(generator);
	  }
	};

	var utils = /*#__PURE__*/Object.freeze({
		__proto__: null,
		unstable_ClassNameGenerator: unstable_ClassNameGenerator,
		capitalize: capitalize$1,
		createChainedFunction: createChainedFunction,
		createSvgIcon: createSvgIcon$1,
		debounce: debounce,
		deprecatedPropType: deprecatedPropType,
		isMuiElement: isMuiElement,
		ownerDocument: ownerDocument,
		ownerWindow: ownerWindow,
		requirePropFactory: requirePropFactory,
		setRef: setRef,
		unstable_useEnhancedEffect: useEnhancedEffect$1,
		unstable_useId: useId,
		unsupportedProp: unsupportedProp,
		useControlled: useControlled,
		useEventCallback: useEventCallback,
		useForkRef: useForkRef,
		useIsFocusVisible: useIsFocusVisible
	});

	function _setPrototypeOf(t, e) {
	  return _setPrototypeOf = Object.setPrototypeOf ? Object.setPrototypeOf.bind() : function (t, e) {
	    return t.__proto__ = e, t;
	  }, _setPrototypeOf(t, e);
	}

	function _inheritsLoose(t, o) {
	  t.prototype = Object.create(o.prototype), t.prototype.constructor = t, _setPrototypeOf(t, o);
	}

	var TransitionGroupContext = /*#__PURE__*/react.createContext(null);

	function _assertThisInitialized(e) {
	  if (void 0 === e) throw new ReferenceError("this hasn't been initialised - super() hasn't been called");
	  return e;
	}

	/**
	 * Given `this.props.children`, return an object mapping key to child.
	 *
	 * @param {*} children `this.props.children`
	 * @return {object} Mapping of key to child
	 */

	function getChildMapping(children, mapFn) {
	  var mapper = function mapper(child) {
	    return mapFn && /*#__PURE__*/react.isValidElement(child) ? mapFn(child) : child;
	  };
	  var result = Object.create(null);
	  if (children) react.Children.map(children, function (c) {
	    return c;
	  }).forEach(function (child) {
	    // run the map function here instead so that the key is the computed one
	    result[child.key] = mapper(child);
	  });
	  return result;
	}
	/**
	 * When you're adding or removing children some may be added or removed in the
	 * same render pass. We want to show *both* since we want to simultaneously
	 * animate elements in and out. This function takes a previous set of keys
	 * and a new set of keys and merges them with its best guess of the correct
	 * ordering. In the future we may expose some of the utilities in
	 * ReactMultiChild to make this easy, but for now React itself does not
	 * directly have this concept of the union of prevChildren and nextChildren
	 * so we implement it here.
	 *
	 * @param {object} prev prev children as returned from
	 * `ReactTransitionChildMapping.getChildMapping()`.
	 * @param {object} next next children as returned from
	 * `ReactTransitionChildMapping.getChildMapping()`.
	 * @return {object} a key set that contains all keys in `prev` and all keys
	 * in `next` in a reasonable order.
	 */

	function mergeChildMappings(prev, next) {
	  prev = prev || {};
	  next = next || {};
	  function getValueForKey(key) {
	    return key in next ? next[key] : prev[key];
	  } // For each key of `next`, the list of keys to insert before that key in
	  // the combined list

	  var nextKeysPending = Object.create(null);
	  var pendingKeys = [];
	  for (var prevKey in prev) {
	    if (prevKey in next) {
	      if (pendingKeys.length) {
	        nextKeysPending[prevKey] = pendingKeys;
	        pendingKeys = [];
	      }
	    } else {
	      pendingKeys.push(prevKey);
	    }
	  }
	  var i;
	  var childMapping = {};
	  for (var nextKey in next) {
	    if (nextKeysPending[nextKey]) {
	      for (i = 0; i < nextKeysPending[nextKey].length; i++) {
	        var pendingNextKey = nextKeysPending[nextKey][i];
	        childMapping[nextKeysPending[nextKey][i]] = getValueForKey(pendingNextKey);
	      }
	    }
	    childMapping[nextKey] = getValueForKey(nextKey);
	  } // Finally, add the keys which didn't appear before any key in `next`

	  for (i = 0; i < pendingKeys.length; i++) {
	    childMapping[pendingKeys[i]] = getValueForKey(pendingKeys[i]);
	  }
	  return childMapping;
	}
	function getProp(child, prop, props) {
	  return props[prop] != null ? props[prop] : child.props[prop];
	}
	function getInitialChildMapping(props, onExited) {
	  return getChildMapping(props.children, function (child) {
	    return /*#__PURE__*/react.cloneElement(child, {
	      onExited: onExited.bind(null, child),
	      in: true,
	      appear: getProp(child, 'appear', props),
	      enter: getProp(child, 'enter', props),
	      exit: getProp(child, 'exit', props)
	    });
	  });
	}
	function getNextChildMapping(nextProps, prevChildMapping, onExited) {
	  var nextChildMapping = getChildMapping(nextProps.children);
	  var children = mergeChildMappings(prevChildMapping, nextChildMapping);
	  Object.keys(children).forEach(function (key) {
	    var child = children[key];
	    if (! /*#__PURE__*/react.isValidElement(child)) return;
	    var hasPrev = key in prevChildMapping;
	    var hasNext = key in nextChildMapping;
	    var prevChild = prevChildMapping[key];
	    var isLeaving = /*#__PURE__*/react.isValidElement(prevChild) && !prevChild.props.in; // item is new (entering)

	    if (hasNext && (!hasPrev || isLeaving)) {
	      // console.log('entering', key)
	      children[key] = /*#__PURE__*/react.cloneElement(child, {
	        onExited: onExited.bind(null, child),
	        in: true,
	        exit: getProp(child, 'exit', nextProps),
	        enter: getProp(child, 'enter', nextProps)
	      });
	    } else if (!hasNext && hasPrev && !isLeaving) {
	      // item is old (exiting)
	      // console.log('leaving', key)
	      children[key] = /*#__PURE__*/react.cloneElement(child, {
	        in: false
	      });
	    } else if (hasNext && hasPrev && /*#__PURE__*/react.isValidElement(prevChild)) {
	      // item hasn't changed transition states
	      // copy over the last transition props;
	      // console.log('unchanged', key)
	      children[key] = /*#__PURE__*/react.cloneElement(child, {
	        onExited: onExited.bind(null, child),
	        in: prevChild.props.in,
	        exit: getProp(child, 'exit', nextProps),
	        enter: getProp(child, 'enter', nextProps)
	      });
	    }
	  });
	  return children;
	}

	var values = Object.values || function (obj) {
	  return Object.keys(obj).map(function (k) {
	    return obj[k];
	  });
	};
	var defaultProps = {
	  component: 'div',
	  childFactory: function childFactory(child) {
	    return child;
	  }
	};
	/**
	 * The `<TransitionGroup>` component manages a set of transition components
	 * (`<Transition>` and `<CSSTransition>`) in a list. Like with the transition
	 * components, `<TransitionGroup>` is a state machine for managing the mounting
	 * and unmounting of components over time.
	 *
	 * Consider the example below. As items are removed or added to the TodoList the
	 * `in` prop is toggled automatically by the `<TransitionGroup>`.
	 *
	 * Note that `<TransitionGroup>`  does not define any animation behavior!
	 * Exactly _how_ a list item animates is up to the individual transition
	 * component. This means you can mix and match animations across different list
	 * items.
	 */

	var TransitionGroup = /*#__PURE__*/function (_React$Component) {
	  _inheritsLoose(TransitionGroup, _React$Component);
	  function TransitionGroup(props, context) {
	    var _this;
	    _this = _React$Component.call(this, props, context) || this;
	    var handleExited = _this.handleExited.bind(_assertThisInitialized(_this)); // Initial children should all be entering, dependent on appear

	    _this.state = {
	      contextValue: {
	        isMounting: true
	      },
	      handleExited: handleExited,
	      firstRender: true
	    };
	    return _this;
	  }
	  var _proto = TransitionGroup.prototype;
	  _proto.componentDidMount = function componentDidMount() {
	    this.mounted = true;
	    this.setState({
	      contextValue: {
	        isMounting: false
	      }
	    });
	  };
	  _proto.componentWillUnmount = function componentWillUnmount() {
	    this.mounted = false;
	  };
	  TransitionGroup.getDerivedStateFromProps = function getDerivedStateFromProps(nextProps, _ref) {
	    var prevChildMapping = _ref.children,
	      handleExited = _ref.handleExited,
	      firstRender = _ref.firstRender;
	    return {
	      children: firstRender ? getInitialChildMapping(nextProps, handleExited) : getNextChildMapping(nextProps, prevChildMapping, handleExited),
	      firstRender: false
	    };
	  } // node is `undefined` when user provided `nodeRef` prop
	;
	  _proto.handleExited = function handleExited(child, node) {
	    var currentChildMapping = getChildMapping(this.props.children);
	    if (child.key in currentChildMapping) return;
	    if (child.props.onExited) {
	      child.props.onExited(node);
	    }
	    if (this.mounted) {
	      this.setState(function (state) {
	        var children = _extends$1({}, state.children);
	        delete children[child.key];
	        return {
	          children: children
	        };
	      });
	    }
	  };
	  _proto.render = function render() {
	    var _this$props = this.props,
	      Component = _this$props.component,
	      childFactory = _this$props.childFactory,
	      props = _objectWithoutPropertiesLoose$1(_this$props, ["component", "childFactory"]);
	    var contextValue = this.state.contextValue;
	    var children = values(this.state.children).map(childFactory);
	    delete props.appear;
	    delete props.enter;
	    delete props.exit;
	    if (Component === null) {
	      return /*#__PURE__*/react.createElement(TransitionGroupContext.Provider, {
	        value: contextValue
	      }, children);
	    }
	    return /*#__PURE__*/react.createElement(TransitionGroupContext.Provider, {
	      value: contextValue
	    }, /*#__PURE__*/react.createElement(Component, props, children));
	  };
	  return TransitionGroup;
	}(react.Component);
	TransitionGroup.propTypes = {};
	TransitionGroup.defaultProps = defaultProps;
	var TransitionGroup$1 = TransitionGroup;

	function getPaperUtilityClass(slot) {
	  return generateUtilityClass('MuiPaper', slot);
	}
	generateUtilityClasses('MuiPaper', ['root', 'rounded', 'outlined', 'elevation', 'elevation0', 'elevation1', 'elevation2', 'elevation3', 'elevation4', 'elevation5', 'elevation6', 'elevation7', 'elevation8', 'elevation9', 'elevation10', 'elevation11', 'elevation12', 'elevation13', 'elevation14', 'elevation15', 'elevation16', 'elevation17', 'elevation18', 'elevation19', 'elevation20', 'elevation21', 'elevation22', 'elevation23', 'elevation24']);

	const _excluded$d = ["className", "component", "elevation", "square", "variant"];
	const useUtilityClasses$a = ownerState => {
	  const {
	    square,
	    elevation,
	    variant,
	    classes
	  } = ownerState;
	  const slots = {
	    root: ['root', variant, !square && 'rounded', variant === 'elevation' && "elevation".concat(elevation)]
	  };
	  return composeClasses(slots, getPaperUtilityClass, classes);
	};
	const PaperRoot = styled$1('div', {
	  name: 'MuiPaper',
	  slot: 'Root',
	  overridesResolver: (props, styles) => {
	    const {
	      ownerState
	    } = props;
	    return [styles.root, styles[ownerState.variant], !ownerState.square && styles.rounded, ownerState.variant === 'elevation' && styles["elevation".concat(ownerState.elevation)]];
	  }
	})(_ref => {
	  let {
	    theme,
	    ownerState
	  } = _ref;
	  var _theme$vars$overlays;
	  return _extends$1({
	    backgroundColor: (theme.vars || theme).palette.background.paper,
	    color: (theme.vars || theme).palette.text.primary,
	    transition: theme.transitions.create('box-shadow')
	  }, !ownerState.square && {
	    borderRadius: theme.shape.borderRadius
	  }, ownerState.variant === 'outlined' && {
	    border: "1px solid ".concat((theme.vars || theme).palette.divider)
	  }, ownerState.variant === 'elevation' && _extends$1({
	    boxShadow: (theme.vars || theme).shadows[ownerState.elevation]
	  }, !theme.vars && theme.palette.mode === 'dark' && {
	    backgroundImage: "linear-gradient(".concat(colorManipulator.alpha('#fff', getOverlayAlpha$1(ownerState.elevation)), ", ").concat(colorManipulator.alpha('#fff', getOverlayAlpha$1(ownerState.elevation)), ")")
	  }, theme.vars && {
	    backgroundImage: (_theme$vars$overlays = theme.vars.overlays) == null ? void 0 : _theme$vars$overlays[ownerState.elevation]
	  }));
	});
	const Paper = /*#__PURE__*/react.forwardRef(function Paper(inProps, ref) {
	  const props = useDefaultProps({
	    props: inProps,
	    name: 'MuiPaper'
	  });
	  const {
	      className,
	      component = 'div',
	      elevation = 1,
	      square = false,
	      variant = 'elevation'
	    } = props,
	    other = _objectWithoutPropertiesLoose$1(props, _excluded$d);
	  const ownerState = _extends$1({}, props, {
	    component,
	    elevation,
	    square,
	    variant
	  });
	  const classes = useUtilityClasses$a(ownerState);
	  return /*#__PURE__*/jsxRuntime.jsx(PaperRoot, _extends$1({
	    as: component,
	    ownerState: ownerState,
	    className: clsx(classes.root, className),
	    ref: ref
	  }, other));
	});
	var Paper$1 = Paper;

	var taggedTemplateLiteral = createCommonjsModule(function (module) {
	  function _taggedTemplateLiteral(e, t) {
	    return t || (t = e.slice(0)), Object.freeze(Object.defineProperties(e, {
	      raw: {
	        value: Object.freeze(t)
	      }
	    }));
	  }
	  module.exports = _taggedTemplateLiteral, module.exports.__esModule = true, module.exports["default"] = module.exports;
	});
	var _taggedTemplateLiteral = /*@__PURE__*/getDefaultExportFromCjs(taggedTemplateLiteral);

	function Ripple(props) {
	  const {
	    className,
	    classes,
	    pulsate = false,
	    rippleX,
	    rippleY,
	    rippleSize,
	    in: inProp,
	    onExited,
	    timeout
	  } = props;
	  const [leaving, setLeaving] = react.useState(false);
	  const rippleClassName = clsx(className, classes.ripple, classes.rippleVisible, pulsate && classes.ripplePulsate);
	  const rippleStyles = {
	    width: rippleSize,
	    height: rippleSize,
	    top: -(rippleSize / 2) + rippleY,
	    left: -(rippleSize / 2) + rippleX
	  };
	  const childClassName = clsx(classes.child, leaving && classes.childLeaving, pulsate && classes.childPulsate);
	  if (!inProp && !leaving) {
	    setLeaving(true);
	  }
	  react.useEffect(() => {
	    if (!inProp && onExited != null) {
	      // react-transition-group#onExited
	      const timeoutId = setTimeout(onExited, timeout);
	      return () => {
	        clearTimeout(timeoutId);
	      };
	    }
	    return undefined;
	  }, [onExited, inProp, timeout]);
	  return /*#__PURE__*/jsxRuntime.jsx("span", {
	    className: rippleClassName,
	    style: rippleStyles,
	    children: /*#__PURE__*/jsxRuntime.jsx("span", {
	      className: childClassName
	    })
	  });
	}

	const touchRippleClasses = generateUtilityClasses('MuiTouchRipple', ['root', 'ripple', 'rippleVisible', 'ripplePulsate', 'child', 'childLeaving', 'childPulsate']);
	var touchRippleClasses$1 = touchRippleClasses;

	var _templateObject, _templateObject2, _templateObject3, _templateObject4;
	const _excluded$c = ["center", "classes", "className"];
	let _ = t => t,
	  _t,
	  _t2,
	  _t3,
	  _t4;
	const DURATION = 550;
	const DELAY_RIPPLE = 80;
	const enterKeyframe = keyframes(_t || (_t = _(_templateObject || (_templateObject = _taggedTemplateLiteral(["\n  0% {\n    transform: scale(0);\n    opacity: 0.1;\n  }\n\n  100% {\n    transform: scale(1);\n    opacity: 0.3;\n  }\n"])))));
	const exitKeyframe = keyframes(_t2 || (_t2 = _(_templateObject2 || (_templateObject2 = _taggedTemplateLiteral(["\n  0% {\n    opacity: 1;\n  }\n\n  100% {\n    opacity: 0;\n  }\n"])))));
	const pulsateKeyframe = keyframes(_t3 || (_t3 = _(_templateObject3 || (_templateObject3 = _taggedTemplateLiteral(["\n  0% {\n    transform: scale(1);\n  }\n\n  50% {\n    transform: scale(0.92);\n  }\n\n  100% {\n    transform: scale(1);\n  }\n"])))));
	const TouchRippleRoot = styled$1('span', {
	  name: 'MuiTouchRipple',
	  slot: 'Root'
	})({
	  overflow: 'hidden',
	  pointerEvents: 'none',
	  position: 'absolute',
	  zIndex: 0,
	  top: 0,
	  right: 0,
	  bottom: 0,
	  left: 0,
	  borderRadius: 'inherit'
	});

	// This `styled()` function invokes keyframes. `styled-components` only supports keyframes
	// in string templates. Do not convert these styles in JS object as it will break.
	const TouchRippleRipple = styled$1(Ripple, {
	  name: 'MuiTouchRipple',
	  slot: 'Ripple'
	})(_t4 || (_t4 = _(_templateObject4 || (_templateObject4 = _taggedTemplateLiteral(["\n  opacity: 0;\n  position: absolute;\n\n  &.", " {\n    opacity: 0.3;\n    transform: scale(1);\n    animation-name: ", ";\n    animation-duration: ", "ms;\n    animation-timing-function: ", ";\n  }\n\n  &.", " {\n    animation-duration: ", "ms;\n  }\n\n  & .", " {\n    opacity: 1;\n    display: block;\n    width: 100%;\n    height: 100%;\n    border-radius: 50%;\n    background-color: currentColor;\n  }\n\n  & .", " {\n    opacity: 0;\n    animation-name: ", ";\n    animation-duration: ", "ms;\n    animation-timing-function: ", ";\n  }\n\n  & .", " {\n    position: absolute;\n    /* @noflip */\n    left: 0px;\n    top: 0;\n    animation-name: ", ";\n    animation-duration: 2500ms;\n    animation-timing-function: ", ";\n    animation-iteration-count: infinite;\n    animation-delay: 200ms;\n  }\n"])))), touchRippleClasses$1.rippleVisible, enterKeyframe, DURATION, _ref => {
	  let {
	    theme
	  } = _ref;
	  return theme.transitions.easing.easeInOut;
	}, touchRippleClasses$1.ripplePulsate, _ref2 => {
	  let {
	    theme
	  } = _ref2;
	  return theme.transitions.duration.shorter;
	}, touchRippleClasses$1.child, touchRippleClasses$1.childLeaving, exitKeyframe, DURATION, _ref3 => {
	  let {
	    theme
	  } = _ref3;
	  return theme.transitions.easing.easeInOut;
	}, touchRippleClasses$1.childPulsate, pulsateKeyframe, _ref4 => {
	  let {
	    theme
	  } = _ref4;
	  return theme.transitions.easing.easeInOut;
	});

	/**
	 * @ignore - internal component.
	 *
	 * TODO v5: Make private
	 */
	const TouchRipple = /*#__PURE__*/react.forwardRef(function TouchRipple(inProps, ref) {
	  const props = useDefaultProps({
	    props: inProps,
	    name: 'MuiTouchRipple'
	  });
	  const {
	      center: centerProp = false,
	      classes = {},
	      className
	    } = props,
	    other = _objectWithoutPropertiesLoose$1(props, _excluded$c);
	  const [ripples, setRipples] = react.useState([]);
	  const nextKey = react.useRef(0);
	  const rippleCallback = react.useRef(null);
	  react.useEffect(() => {
	    if (rippleCallback.current) {
	      rippleCallback.current();
	      rippleCallback.current = null;
	    }
	  }, [ripples]);

	  // Used to filter out mouse emulated events on mobile.
	  const ignoringMouseDown = react.useRef(false);
	  // We use a timer in order to only show the ripples for touch "click" like events.
	  // We don't want to display the ripple for touch scroll events.
	  const startTimer = useTimeout();

	  // This is the hook called once the previous timeout is ready.
	  const startTimerCommit = react.useRef(null);
	  const container = react.useRef(null);
	  const startCommit = react.useCallback(params => {
	    const {
	      pulsate,
	      rippleX,
	      rippleY,
	      rippleSize,
	      cb
	    } = params;
	    setRipples(oldRipples => [...oldRipples, /*#__PURE__*/jsxRuntime.jsx(TouchRippleRipple, {
	      classes: {
	        ripple: clsx(classes.ripple, touchRippleClasses$1.ripple),
	        rippleVisible: clsx(classes.rippleVisible, touchRippleClasses$1.rippleVisible),
	        ripplePulsate: clsx(classes.ripplePulsate, touchRippleClasses$1.ripplePulsate),
	        child: clsx(classes.child, touchRippleClasses$1.child),
	        childLeaving: clsx(classes.childLeaving, touchRippleClasses$1.childLeaving),
	        childPulsate: clsx(classes.childPulsate, touchRippleClasses$1.childPulsate)
	      },
	      timeout: DURATION,
	      pulsate: pulsate,
	      rippleX: rippleX,
	      rippleY: rippleY,
	      rippleSize: rippleSize
	    }, nextKey.current)]);
	    nextKey.current += 1;
	    rippleCallback.current = cb;
	  }, [classes]);
	  const start = react.useCallback(function () {
	    let event = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : {};
	    let options = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : {};
	    let cb = arguments.length > 2 && arguments[2] !== undefined ? arguments[2] : () => {};
	    const {
	      pulsate = false,
	      center = centerProp || options.pulsate,
	      fakeElement = false // For test purposes
	    } = options;
	    if ((event == null ? void 0 : event.type) === 'mousedown' && ignoringMouseDown.current) {
	      ignoringMouseDown.current = false;
	      return;
	    }
	    if ((event == null ? void 0 : event.type) === 'touchstart') {
	      ignoringMouseDown.current = true;
	    }
	    const element = fakeElement ? null : container.current;
	    const rect = element ? element.getBoundingClientRect() : {
	      width: 0,
	      height: 0,
	      left: 0,
	      top: 0
	    };

	    // Get the size of the ripple
	    let rippleX;
	    let rippleY;
	    let rippleSize;
	    if (center || event === undefined || event.clientX === 0 && event.clientY === 0 || !event.clientX && !event.touches) {
	      rippleX = Math.round(rect.width / 2);
	      rippleY = Math.round(rect.height / 2);
	    } else {
	      const {
	        clientX,
	        clientY
	      } = event.touches && event.touches.length > 0 ? event.touches[0] : event;
	      rippleX = Math.round(clientX - rect.left);
	      rippleY = Math.round(clientY - rect.top);
	    }
	    if (center) {
	      rippleSize = Math.sqrt((2 * rect.width ** 2 + rect.height ** 2) / 3);

	      // For some reason the animation is broken on Mobile Chrome if the size is even.
	      if (rippleSize % 2 === 0) {
	        rippleSize += 1;
	      }
	    } else {
	      const sizeX = Math.max(Math.abs((element ? element.clientWidth : 0) - rippleX), rippleX) * 2 + 2;
	      const sizeY = Math.max(Math.abs((element ? element.clientHeight : 0) - rippleY), rippleY) * 2 + 2;
	      rippleSize = Math.sqrt(sizeX ** 2 + sizeY ** 2);
	    }

	    // Touche devices
	    if (event != null && event.touches) {
	      // check that this isn't another touchstart due to multitouch
	      // otherwise we will only clear a single timer when unmounting while two
	      // are running
	      if (startTimerCommit.current === null) {
	        // Prepare the ripple effect.
	        startTimerCommit.current = () => {
	          startCommit({
	            pulsate,
	            rippleX,
	            rippleY,
	            rippleSize,
	            cb
	          });
	        };
	        // Delay the execution of the ripple effect.
	        // We have to make a tradeoff with this delay value.
	        startTimer.start(DELAY_RIPPLE, () => {
	          if (startTimerCommit.current) {
	            startTimerCommit.current();
	            startTimerCommit.current = null;
	          }
	        });
	      }
	    } else {
	      startCommit({
	        pulsate,
	        rippleX,
	        rippleY,
	        rippleSize,
	        cb
	      });
	    }
	  }, [centerProp, startCommit, startTimer]);
	  const pulsate = react.useCallback(() => {
	    start({}, {
	      pulsate: true
	    });
	  }, [start]);
	  const stop = react.useCallback((event, cb) => {
	    startTimer.clear();

	    // The touch interaction occurs too quickly.
	    // We still want to show ripple effect.
	    if ((event == null ? void 0 : event.type) === 'touchend' && startTimerCommit.current) {
	      startTimerCommit.current();
	      startTimerCommit.current = null;
	      startTimer.start(0, () => {
	        stop(event, cb);
	      });
	      return;
	    }
	    startTimerCommit.current = null;
	    setRipples(oldRipples => {
	      if (oldRipples.length > 0) {
	        return oldRipples.slice(1);
	      }
	      return oldRipples;
	    });
	    rippleCallback.current = cb;
	  }, [startTimer]);
	  react.useImperativeHandle(ref, () => ({
	    pulsate,
	    start,
	    stop
	  }), [pulsate, start, stop]);
	  return /*#__PURE__*/jsxRuntime.jsx(TouchRippleRoot, _extends$1({
	    className: clsx(touchRippleClasses$1.root, classes.root, className),
	    ref: container
	  }, other, {
	    children: /*#__PURE__*/jsxRuntime.jsx(TransitionGroup$1, {
	      component: null,
	      exit: true,
	      children: ripples
	    })
	  }));
	});
	var TouchRipple$1 = TouchRipple;

	function getButtonBaseUtilityClass(slot) {
	  return generateUtilityClass('MuiButtonBase', slot);
	}
	const buttonBaseClasses = generateUtilityClasses('MuiButtonBase', ['root', 'disabled', 'focusVisible']);
	var buttonBaseClasses$1 = buttonBaseClasses;

	const _excluded$b = ["action", "centerRipple", "children", "className", "component", "disabled", "disableRipple", "disableTouchRipple", "focusRipple", "focusVisibleClassName", "LinkComponent", "onBlur", "onClick", "onContextMenu", "onDragLeave", "onFocus", "onFocusVisible", "onKeyDown", "onKeyUp", "onMouseDown", "onMouseLeave", "onMouseUp", "onTouchEnd", "onTouchMove", "onTouchStart", "tabIndex", "TouchRippleProps", "touchRippleRef", "type"];
	const useUtilityClasses$9 = ownerState => {
	  const {
	    disabled,
	    focusVisible,
	    focusVisibleClassName,
	    classes
	  } = ownerState;
	  const slots = {
	    root: ['root', disabled && 'disabled', focusVisible && 'focusVisible']
	  };
	  const composedClasses = composeClasses(slots, getButtonBaseUtilityClass, classes);
	  if (focusVisible && focusVisibleClassName) {
	    composedClasses.root += " ".concat(focusVisibleClassName);
	  }
	  return composedClasses;
	};
	const ButtonBaseRoot = styled$1('button', {
	  name: 'MuiButtonBase',
	  slot: 'Root',
	  overridesResolver: (props, styles) => styles.root
	})({
	  display: 'inline-flex',
	  alignItems: 'center',
	  justifyContent: 'center',
	  position: 'relative',
	  boxSizing: 'border-box',
	  WebkitTapHighlightColor: 'transparent',
	  backgroundColor: 'transparent',
	  // Reset default value
	  // We disable the focus ring for mouse, touch and keyboard users.
	  outline: 0,
	  border: 0,
	  margin: 0,
	  // Remove the margin in Safari
	  borderRadius: 0,
	  padding: 0,
	  // Remove the padding in Firefox
	  cursor: 'pointer',
	  userSelect: 'none',
	  verticalAlign: 'middle',
	  MozAppearance: 'none',
	  // Reset
	  WebkitAppearance: 'none',
	  // Reset
	  textDecoration: 'none',
	  // So we take precedent over the style of a native <a /> element.
	  color: 'inherit',
	  '&::-moz-focus-inner': {
	    borderStyle: 'none' // Remove Firefox dotted outline.
	  },
	  ["&.".concat(buttonBaseClasses$1.disabled)]: {
	    pointerEvents: 'none',
	    // Disable link interactions
	    cursor: 'default'
	  },
	  '@media print': {
	    colorAdjust: 'exact'
	  }
	});

	/**
	 * `ButtonBase` contains as few styles as possible.
	 * It aims to be a simple building block for creating a button.
	 * It contains a load of style reset and some focus/ripple logic.
	 */
	const ButtonBase = /*#__PURE__*/react.forwardRef(function ButtonBase(inProps, ref) {
	  const props = useDefaultProps({
	    props: inProps,
	    name: 'MuiButtonBase'
	  });
	  const {
	      action,
	      centerRipple = false,
	      children,
	      className,
	      component = 'button',
	      disabled = false,
	      disableRipple = false,
	      disableTouchRipple = false,
	      focusRipple = false,
	      LinkComponent = 'a',
	      onBlur,
	      onClick,
	      onContextMenu,
	      onDragLeave,
	      onFocus,
	      onFocusVisible,
	      onKeyDown,
	      onKeyUp,
	      onMouseDown,
	      onMouseLeave,
	      onMouseUp,
	      onTouchEnd,
	      onTouchMove,
	      onTouchStart,
	      tabIndex = 0,
	      TouchRippleProps,
	      touchRippleRef,
	      type
	    } = props,
	    other = _objectWithoutPropertiesLoose$1(props, _excluded$b);
	  const buttonRef = react.useRef(null);
	  const rippleRef = react.useRef(null);
	  const handleRippleRef = useForkRef(rippleRef, touchRippleRef);
	  const {
	    isFocusVisibleRef,
	    onFocus: handleFocusVisible,
	    onBlur: handleBlurVisible,
	    ref: focusVisibleRef
	  } = useIsFocusVisible();
	  const [focusVisible, setFocusVisible] = react.useState(false);
	  if (disabled && focusVisible) {
	    setFocusVisible(false);
	  }
	  react.useImperativeHandle(action, () => ({
	    focusVisible: () => {
	      setFocusVisible(true);
	      buttonRef.current.focus();
	    }
	  }), []);
	  const [mountedState, setMountedState] = react.useState(false);
	  react.useEffect(() => {
	    setMountedState(true);
	  }, []);
	  const enableTouchRipple = mountedState && !disableRipple && !disabled;
	  react.useEffect(() => {
	    if (focusVisible && focusRipple && !disableRipple && mountedState) {
	      rippleRef.current.pulsate();
	    }
	  }, [disableRipple, focusRipple, focusVisible, mountedState]);
	  function useRippleHandler(rippleAction, eventCallback) {
	    let skipRippleAction = arguments.length > 2 && arguments[2] !== undefined ? arguments[2] : disableTouchRipple;
	    return useEventCallback(event => {
	      if (eventCallback) {
	        eventCallback(event);
	      }
	      const ignore = skipRippleAction;
	      if (!ignore && rippleRef.current) {
	        rippleRef.current[rippleAction](event);
	      }
	      return true;
	    });
	  }
	  const handleMouseDown = useRippleHandler('start', onMouseDown);
	  const handleContextMenu = useRippleHandler('stop', onContextMenu);
	  const handleDragLeave = useRippleHandler('stop', onDragLeave);
	  const handleMouseUp = useRippleHandler('stop', onMouseUp);
	  const handleMouseLeave = useRippleHandler('stop', event => {
	    if (focusVisible) {
	      event.preventDefault();
	    }
	    if (onMouseLeave) {
	      onMouseLeave(event);
	    }
	  });
	  const handleTouchStart = useRippleHandler('start', onTouchStart);
	  const handleTouchEnd = useRippleHandler('stop', onTouchEnd);
	  const handleTouchMove = useRippleHandler('stop', onTouchMove);
	  const handleBlur = useRippleHandler('stop', event => {
	    handleBlurVisible(event);
	    if (isFocusVisibleRef.current === false) {
	      setFocusVisible(false);
	    }
	    if (onBlur) {
	      onBlur(event);
	    }
	  }, false);
	  const handleFocus = useEventCallback(event => {
	    // Fix for https://github.com/facebook/react/issues/7769
	    if (!buttonRef.current) {
	      buttonRef.current = event.currentTarget;
	    }
	    handleFocusVisible(event);
	    if (isFocusVisibleRef.current === true) {
	      setFocusVisible(true);
	      if (onFocusVisible) {
	        onFocusVisible(event);
	      }
	    }
	    if (onFocus) {
	      onFocus(event);
	    }
	  });
	  const isNonNativeButton = () => {
	    const button = buttonRef.current;
	    return component && component !== 'button' && !(button.tagName === 'A' && button.href);
	  };

	  /**
	   * IE11 shim for https://developer.mozilla.org/en-US/docs/Web/API/KeyboardEvent/repeat
	   */
	  const keydownRef = react.useRef(false);
	  const handleKeyDown = useEventCallback(event => {
	    // Check if key is already down to avoid repeats being counted as multiple activations
	    if (focusRipple && !keydownRef.current && focusVisible && rippleRef.current && event.key === ' ') {
	      keydownRef.current = true;
	      rippleRef.current.stop(event, () => {
	        rippleRef.current.start(event);
	      });
	    }
	    if (event.target === event.currentTarget && isNonNativeButton() && event.key === ' ') {
	      event.preventDefault();
	    }
	    if (onKeyDown) {
	      onKeyDown(event);
	    }

	    // Keyboard accessibility for non interactive elements
	    if (event.target === event.currentTarget && isNonNativeButton() && event.key === 'Enter' && !disabled) {
	      event.preventDefault();
	      if (onClick) {
	        onClick(event);
	      }
	    }
	  });
	  const handleKeyUp = useEventCallback(event => {
	    // calling preventDefault in keyUp on a <button> will not dispatch a click event if Space is pressed
	    // https://codesandbox.io/p/sandbox/button-keyup-preventdefault-dn7f0
	    if (focusRipple && event.key === ' ' && rippleRef.current && focusVisible && !event.defaultPrevented) {
	      keydownRef.current = false;
	      rippleRef.current.stop(event, () => {
	        rippleRef.current.pulsate(event);
	      });
	    }
	    if (onKeyUp) {
	      onKeyUp(event);
	    }

	    // Keyboard accessibility for non interactive elements
	    if (onClick && event.target === event.currentTarget && isNonNativeButton() && event.key === ' ' && !event.defaultPrevented) {
	      onClick(event);
	    }
	  });
	  let ComponentProp = component;
	  if (ComponentProp === 'button' && (other.href || other.to)) {
	    ComponentProp = LinkComponent;
	  }
	  const buttonProps = {};
	  if (ComponentProp === 'button') {
	    buttonProps.type = type === undefined ? 'button' : type;
	    buttonProps.disabled = disabled;
	  } else {
	    if (!other.href && !other.to) {
	      buttonProps.role = 'button';
	    }
	    if (disabled) {
	      buttonProps['aria-disabled'] = disabled;
	    }
	  }
	  const handleRef = useForkRef(ref, focusVisibleRef, buttonRef);
	  const ownerState = _extends$1({}, props, {
	    centerRipple,
	    component,
	    disabled,
	    disableRipple,
	    disableTouchRipple,
	    focusRipple,
	    tabIndex,
	    focusVisible
	  });
	  const classes = useUtilityClasses$9(ownerState);
	  return /*#__PURE__*/jsxRuntime.jsxs(ButtonBaseRoot, _extends$1({
	    as: ComponentProp,
	    className: clsx(classes.root, className),
	    ownerState: ownerState,
	    onBlur: handleBlur,
	    onClick: onClick,
	    onContextMenu: handleContextMenu,
	    onFocus: handleFocus,
	    onKeyDown: handleKeyDown,
	    onKeyUp: handleKeyUp,
	    onMouseDown: handleMouseDown,
	    onMouseLeave: handleMouseLeave,
	    onMouseUp: handleMouseUp,
	    onDragLeave: handleDragLeave,
	    onTouchEnd: handleTouchEnd,
	    onTouchMove: handleTouchMove,
	    onTouchStart: handleTouchStart,
	    ref: handleRef,
	    tabIndex: disabled ? -1 : tabIndex,
	    type: type
	  }, buttonProps, other, {
	    children: [children, enableTouchRipple ? /*#__PURE__*/
	    /* TouchRipple is only needed client-side, x2 boost on the server. */
	    jsxRuntime.jsx(TouchRipple$1, _extends$1({
	      ref: handleRippleRef,
	      center: centerRipple
	    }, TouchRippleProps)) : null]
	  }));
	});
	var ButtonBase$1 = ButtonBase;

	function getTypographyUtilityClass(slot) {
	  return generateUtilityClass('MuiTypography', slot);
	}
	generateUtilityClasses('MuiTypography', ['root', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'subtitle1', 'subtitle2', 'body1', 'body2', 'inherit', 'button', 'caption', 'overline', 'alignLeft', 'alignRight', 'alignCenter', 'alignJustify', 'noWrap', 'gutterBottom', 'paragraph']);

	const _excluded$a = ["align", "className", "component", "gutterBottom", "noWrap", "paragraph", "variant", "variantMapping"];
	const useUtilityClasses$8 = ownerState => {
	  const {
	    align,
	    gutterBottom,
	    noWrap,
	    paragraph,
	    variant,
	    classes
	  } = ownerState;
	  const slots = {
	    root: ['root', variant, ownerState.align !== 'inherit' && "align".concat(capitalize$1(align)), gutterBottom && 'gutterBottom', noWrap && 'noWrap', paragraph && 'paragraph']
	  };
	  return composeClasses(slots, getTypographyUtilityClass, classes);
	};
	const TypographyRoot = styled$1('span', {
	  name: 'MuiTypography',
	  slot: 'Root',
	  overridesResolver: (props, styles) => {
	    const {
	      ownerState
	    } = props;
	    return [styles.root, ownerState.variant && styles[ownerState.variant], ownerState.align !== 'inherit' && styles["align".concat(capitalize$1(ownerState.align))], ownerState.noWrap && styles.noWrap, ownerState.gutterBottom && styles.gutterBottom, ownerState.paragraph && styles.paragraph];
	  }
	})(_ref => {
	  let {
	    theme,
	    ownerState
	  } = _ref;
	  return _extends$1({
	    margin: 0
	  }, ownerState.variant === 'inherit' && {
	    // Some elements, like <button> on Chrome have default font that doesn't inherit, reset this.
	    font: 'inherit'
	  }, ownerState.variant !== 'inherit' && theme.typography[ownerState.variant], ownerState.align !== 'inherit' && {
	    textAlign: ownerState.align
	  }, ownerState.noWrap && {
	    overflow: 'hidden',
	    textOverflow: 'ellipsis',
	    whiteSpace: 'nowrap'
	  }, ownerState.gutterBottom && {
	    marginBottom: '0.35em'
	  }, ownerState.paragraph && {
	    marginBottom: 16
	  });
	});
	const defaultVariantMapping = {
	  h1: 'h1',
	  h2: 'h2',
	  h3: 'h3',
	  h4: 'h4',
	  h5: 'h5',
	  h6: 'h6',
	  subtitle1: 'h6',
	  subtitle2: 'h6',
	  body1: 'p',
	  body2: 'p',
	  inherit: 'p'
	};

	// TODO v6: deprecate these color values in v5.x and remove the transformation in v6
	const colorTransformations = {
	  primary: 'primary.main',
	  textPrimary: 'text.primary',
	  secondary: 'secondary.main',
	  textSecondary: 'text.secondary',
	  error: 'error.main'
	};
	const transformDeprecatedColors = color => {
	  return colorTransformations[color] || color;
	};
	const Typography = /*#__PURE__*/react.forwardRef(function Typography(inProps, ref) {
	  const themeProps = useDefaultProps({
	    props: inProps,
	    name: 'MuiTypography'
	  });
	  const color = transformDeprecatedColors(themeProps.color);
	  const props = extendSxProp(_extends$1({}, themeProps, {
	    color
	  }));
	  const {
	      align = 'inherit',
	      className,
	      component,
	      gutterBottom = false,
	      noWrap = false,
	      paragraph = false,
	      variant = 'body1',
	      variantMapping = defaultVariantMapping
	    } = props,
	    other = _objectWithoutPropertiesLoose$1(props, _excluded$a);
	  const ownerState = _extends$1({}, props, {
	    align,
	    color,
	    className,
	    component,
	    gutterBottom,
	    noWrap,
	    paragraph,
	    variant,
	    variantMapping
	  });
	  const Component = component || (paragraph ? 'p' : variantMapping[variant] || defaultVariantMapping[variant]) || 'span';
	  const classes = useUtilityClasses$8(ownerState);
	  return /*#__PURE__*/jsxRuntime.jsx(TypographyRoot, _extends$1({
	    as: Component,
	    ref: ref,
	    ownerState: ownerState,
	    className: clsx(classes.root, className)
	  }, other));
	});
	var Typography$1 = Typography;

	function getAppBarUtilityClass(slot) {
	  return generateUtilityClass('MuiAppBar', slot);
	}
	generateUtilityClasses('MuiAppBar', ['root', 'positionFixed', 'positionAbsolute', 'positionSticky', 'positionStatic', 'positionRelative', 'colorDefault', 'colorPrimary', 'colorSecondary', 'colorInherit', 'colorTransparent', 'colorError', 'colorInfo', 'colorSuccess', 'colorWarning']);

	const _excluded$9 = ["className", "color", "enableColorOnDark", "position"];
	const useUtilityClasses$7 = ownerState => {
	  const {
	    color,
	    position,
	    classes
	  } = ownerState;
	  const slots = {
	    root: ['root', "color".concat(capitalize$1(color)), "position".concat(capitalize$1(position))]
	  };
	  return composeClasses(slots, getAppBarUtilityClass, classes);
	};

	// var2 is the fallback.
	// Ex. var1: 'var(--a)', var2: 'var(--b)'; return: 'var(--a, var(--b))'
	const joinVars = (var1, var2) => var1 ? "".concat(var1 == null ? void 0 : var1.replace(')', ''), ", ").concat(var2, ")") : var2;
	const AppBarRoot = styled$1(Paper$1, {
	  name: 'MuiAppBar',
	  slot: 'Root',
	  overridesResolver: (props, styles) => {
	    const {
	      ownerState
	    } = props;
	    return [styles.root, styles["position".concat(capitalize$1(ownerState.position))], styles["color".concat(capitalize$1(ownerState.color))]];
	  }
	})(_ref => {
	  let {
	    theme,
	    ownerState
	  } = _ref;
	  const backgroundColorDefault = theme.palette.mode === 'light' ? theme.palette.grey[100] : theme.palette.grey[900];
	  return _extends$1({
	    display: 'flex',
	    flexDirection: 'column',
	    width: '100%',
	    boxSizing: 'border-box',
	    // Prevent padding issue with the Modal and fixed positioned AppBar.
	    flexShrink: 0
	  }, ownerState.position === 'fixed' && {
	    position: 'fixed',
	    zIndex: (theme.vars || theme).zIndex.appBar,
	    top: 0,
	    left: 'auto',
	    right: 0,
	    '@media print': {
	      // Prevent the app bar to be visible on each printed page.
	      position: 'absolute'
	    }
	  }, ownerState.position === 'absolute' && {
	    position: 'absolute',
	    zIndex: (theme.vars || theme).zIndex.appBar,
	    top: 0,
	    left: 'auto',
	    right: 0
	  }, ownerState.position === 'sticky' && {
	    // ⚠️ sticky is not supported by IE11.
	    position: 'sticky',
	    zIndex: (theme.vars || theme).zIndex.appBar,
	    top: 0,
	    left: 'auto',
	    right: 0
	  }, ownerState.position === 'static' && {
	    position: 'static'
	  }, ownerState.position === 'relative' && {
	    position: 'relative'
	  }, !theme.vars && _extends$1({}, ownerState.color === 'default' && {
	    backgroundColor: backgroundColorDefault,
	    color: theme.palette.getContrastText(backgroundColorDefault)
	  }, ownerState.color && ownerState.color !== 'default' && ownerState.color !== 'inherit' && ownerState.color !== 'transparent' && {
	    backgroundColor: theme.palette[ownerState.color].main,
	    color: theme.palette[ownerState.color].contrastText
	  }, ownerState.color === 'inherit' && {
	    color: 'inherit'
	  }, theme.palette.mode === 'dark' && !ownerState.enableColorOnDark && {
	    backgroundColor: null,
	    color: null
	  }, ownerState.color === 'transparent' && _extends$1({
	    backgroundColor: 'transparent',
	    color: 'inherit'
	  }, theme.palette.mode === 'dark' && {
	    backgroundImage: 'none'
	  })), theme.vars && _extends$1({}, ownerState.color === 'default' && {
	    '--AppBar-background': ownerState.enableColorOnDark ? theme.vars.palette.AppBar.defaultBg : joinVars(theme.vars.palette.AppBar.darkBg, theme.vars.palette.AppBar.defaultBg),
	    '--AppBar-color': ownerState.enableColorOnDark ? theme.vars.palette.text.primary : joinVars(theme.vars.palette.AppBar.darkColor, theme.vars.palette.text.primary)
	  }, ownerState.color && !ownerState.color.match(/^(default|inherit|transparent)$/) && {
	    '--AppBar-background': ownerState.enableColorOnDark ? theme.vars.palette[ownerState.color].main : joinVars(theme.vars.palette.AppBar.darkBg, theme.vars.palette[ownerState.color].main),
	    '--AppBar-color': ownerState.enableColorOnDark ? theme.vars.palette[ownerState.color].contrastText : joinVars(theme.vars.palette.AppBar.darkColor, theme.vars.palette[ownerState.color].contrastText)
	  }, !['inherit', 'transparent'].includes(ownerState.color) && {
	    backgroundColor: 'var(--AppBar-background)'
	  }, {
	    color: ownerState.color === 'inherit' ? 'inherit' : 'var(--AppBar-color)'
	  }, ownerState.color === 'transparent' && {
	    backgroundImage: 'none',
	    backgroundColor: 'transparent',
	    color: 'inherit'
	  }));
	});
	const AppBar = /*#__PURE__*/react.forwardRef(function AppBar(inProps, ref) {
	  const props = useDefaultProps({
	    props: inProps,
	    name: 'MuiAppBar'
	  });
	  const {
	      className,
	      color = 'primary',
	      enableColorOnDark = false,
	      position = 'fixed'
	    } = props,
	    other = _objectWithoutPropertiesLoose$1(props, _excluded$9);
	  const ownerState = _extends$1({}, props, {
	    color,
	    position,
	    enableColorOnDark
	  });
	  const classes = useUtilityClasses$7(ownerState);
	  return /*#__PURE__*/jsxRuntime.jsx(AppBarRoot, _extends$1({
	    square: true,
	    component: "header",
	    ownerState: ownerState,
	    elevation: 4,
	    className: clsx(classes.root, className, position === 'fixed' && 'mui-fixed'),
	    ref: ref
	  }, other));
	});
	var AppBar$1 = AppBar;

	const boxClasses = generateUtilityClasses('MuiBox', ['root']);
	var boxClasses$1 = boxClasses;

	const defaultTheme = createTheme();
	const Box = createBox({
	  themeId: THEME_ID,
	  defaultTheme,
	  defaultClassName: boxClasses$1.root,
	  generateClassName: ClassNameGenerator$1.generate
	});
	var Box$1 = Box;

	function getButtonUtilityClass(slot) {
	  return generateUtilityClass('MuiButton', slot);
	}
	const buttonClasses = generateUtilityClasses('MuiButton', ['root', 'text', 'textInherit', 'textPrimary', 'textSecondary', 'textSuccess', 'textError', 'textInfo', 'textWarning', 'outlined', 'outlinedInherit', 'outlinedPrimary', 'outlinedSecondary', 'outlinedSuccess', 'outlinedError', 'outlinedInfo', 'outlinedWarning', 'contained', 'containedInherit', 'containedPrimary', 'containedSecondary', 'containedSuccess', 'containedError', 'containedInfo', 'containedWarning', 'disableElevation', 'focusVisible', 'disabled', 'colorInherit', 'colorPrimary', 'colorSecondary', 'colorSuccess', 'colorError', 'colorInfo', 'colorWarning', 'textSizeSmall', 'textSizeMedium', 'textSizeLarge', 'outlinedSizeSmall', 'outlinedSizeMedium', 'outlinedSizeLarge', 'containedSizeSmall', 'containedSizeMedium', 'containedSizeLarge', 'sizeMedium', 'sizeSmall', 'sizeLarge', 'fullWidth', 'startIcon', 'endIcon', 'icon', 'iconSizeSmall', 'iconSizeMedium', 'iconSizeLarge']);
	var buttonClasses$1 = buttonClasses;

	/**
	 * @ignore - internal component.
	 */
	const ButtonGroupContext = /*#__PURE__*/react.createContext({});
	var ButtonGroupContext$1 = ButtonGroupContext;

	/**
	 * @ignore - internal component.
	 */
	const ButtonGroupButtonContext = /*#__PURE__*/react.createContext(undefined);
	var ButtonGroupButtonContext$1 = ButtonGroupButtonContext;

	const _excluded$8 = ["children", "color", "component", "className", "disabled", "disableElevation", "disableFocusRipple", "endIcon", "focusVisibleClassName", "fullWidth", "size", "startIcon", "type", "variant"];
	const useUtilityClasses$6 = ownerState => {
	  const {
	    color,
	    disableElevation,
	    fullWidth,
	    size,
	    variant,
	    classes
	  } = ownerState;
	  const slots = {
	    root: ['root', variant, "".concat(variant).concat(capitalize$1(color)), "size".concat(capitalize$1(size)), "".concat(variant, "Size").concat(capitalize$1(size)), "color".concat(capitalize$1(color)), disableElevation && 'disableElevation', fullWidth && 'fullWidth'],
	    label: ['label'],
	    startIcon: ['icon', 'startIcon', "iconSize".concat(capitalize$1(size))],
	    endIcon: ['icon', 'endIcon', "iconSize".concat(capitalize$1(size))]
	  };
	  const composedClasses = composeClasses(slots, getButtonUtilityClass, classes);
	  return _extends$1({}, classes, composedClasses);
	};
	const commonIconStyles = ownerState => _extends$1({}, ownerState.size === 'small' && {
	  '& > *:nth-of-type(1)': {
	    fontSize: 18
	  }
	}, ownerState.size === 'medium' && {
	  '& > *:nth-of-type(1)': {
	    fontSize: 20
	  }
	}, ownerState.size === 'large' && {
	  '& > *:nth-of-type(1)': {
	    fontSize: 22
	  }
	});
	const ButtonRoot = styled$1(ButtonBase$1, {
	  shouldForwardProp: prop => rootShouldForwardProp$1(prop) || prop === 'classes',
	  name: 'MuiButton',
	  slot: 'Root',
	  overridesResolver: (props, styles) => {
	    const {
	      ownerState
	    } = props;
	    return [styles.root, styles[ownerState.variant], styles["".concat(ownerState.variant).concat(capitalize$1(ownerState.color))], styles["size".concat(capitalize$1(ownerState.size))], styles["".concat(ownerState.variant, "Size").concat(capitalize$1(ownerState.size))], ownerState.color === 'inherit' && styles.colorInherit, ownerState.disableElevation && styles.disableElevation, ownerState.fullWidth && styles.fullWidth];
	  }
	})(_ref => {
	  let {
	    theme,
	    ownerState
	  } = _ref;
	  var _theme$palette$getCon, _theme$palette;
	  const inheritContainedBackgroundColor = theme.palette.mode === 'light' ? theme.palette.grey[300] : theme.palette.grey[800];
	  const inheritContainedHoverBackgroundColor = theme.palette.mode === 'light' ? theme.palette.grey.A100 : theme.palette.grey[700];
	  return _extends$1({}, theme.typography.button, {
	    minWidth: 64,
	    padding: '6px 16px',
	    borderRadius: (theme.vars || theme).shape.borderRadius,
	    transition: theme.transitions.create(['background-color', 'box-shadow', 'border-color', 'color'], {
	      duration: theme.transitions.duration.short
	    }),
	    '&:hover': _extends$1({
	      textDecoration: 'none',
	      backgroundColor: theme.vars ? "rgba(".concat(theme.vars.palette.text.primaryChannel, " / ").concat(theme.vars.palette.action.hoverOpacity, ")") : colorManipulator.alpha(theme.palette.text.primary, theme.palette.action.hoverOpacity),
	      // Reset on touch devices, it doesn't add specificity
	      '@media (hover: none)': {
	        backgroundColor: 'transparent'
	      }
	    }, ownerState.variant === 'text' && ownerState.color !== 'inherit' && {
	      backgroundColor: theme.vars ? "rgba(".concat(theme.vars.palette[ownerState.color].mainChannel, " / ").concat(theme.vars.palette.action.hoverOpacity, ")") : colorManipulator.alpha(theme.palette[ownerState.color].main, theme.palette.action.hoverOpacity),
	      // Reset on touch devices, it doesn't add specificity
	      '@media (hover: none)': {
	        backgroundColor: 'transparent'
	      }
	    }, ownerState.variant === 'outlined' && ownerState.color !== 'inherit' && {
	      border: "1px solid ".concat((theme.vars || theme).palette[ownerState.color].main),
	      backgroundColor: theme.vars ? "rgba(".concat(theme.vars.palette[ownerState.color].mainChannel, " / ").concat(theme.vars.palette.action.hoverOpacity, ")") : colorManipulator.alpha(theme.palette[ownerState.color].main, theme.palette.action.hoverOpacity),
	      // Reset on touch devices, it doesn't add specificity
	      '@media (hover: none)': {
	        backgroundColor: 'transparent'
	      }
	    }, ownerState.variant === 'contained' && {
	      backgroundColor: theme.vars ? theme.vars.palette.Button.inheritContainedHoverBg : inheritContainedHoverBackgroundColor,
	      boxShadow: (theme.vars || theme).shadows[4],
	      // Reset on touch devices, it doesn't add specificity
	      '@media (hover: none)': {
	        boxShadow: (theme.vars || theme).shadows[2],
	        backgroundColor: (theme.vars || theme).palette.grey[300]
	      }
	    }, ownerState.variant === 'contained' && ownerState.color !== 'inherit' && {
	      backgroundColor: (theme.vars || theme).palette[ownerState.color].dark,
	      // Reset on touch devices, it doesn't add specificity
	      '@media (hover: none)': {
	        backgroundColor: (theme.vars || theme).palette[ownerState.color].main
	      }
	    }),
	    '&:active': _extends$1({}, ownerState.variant === 'contained' && {
	      boxShadow: (theme.vars || theme).shadows[8]
	    }),
	    ["&.".concat(buttonClasses$1.focusVisible)]: _extends$1({}, ownerState.variant === 'contained' && {
	      boxShadow: (theme.vars || theme).shadows[6]
	    }),
	    ["&.".concat(buttonClasses$1.disabled)]: _extends$1({
	      color: (theme.vars || theme).palette.action.disabled
	    }, ownerState.variant === 'outlined' && {
	      border: "1px solid ".concat((theme.vars || theme).palette.action.disabledBackground)
	    }, ownerState.variant === 'contained' && {
	      color: (theme.vars || theme).palette.action.disabled,
	      boxShadow: (theme.vars || theme).shadows[0],
	      backgroundColor: (theme.vars || theme).palette.action.disabledBackground
	    })
	  }, ownerState.variant === 'text' && {
	    padding: '6px 8px'
	  }, ownerState.variant === 'text' && ownerState.color !== 'inherit' && {
	    color: (theme.vars || theme).palette[ownerState.color].main
	  }, ownerState.variant === 'outlined' && {
	    padding: '5px 15px',
	    border: '1px solid currentColor'
	  }, ownerState.variant === 'outlined' && ownerState.color !== 'inherit' && {
	    color: (theme.vars || theme).palette[ownerState.color].main,
	    border: theme.vars ? "1px solid rgba(".concat(theme.vars.palette[ownerState.color].mainChannel, " / 0.5)") : "1px solid ".concat(colorManipulator.alpha(theme.palette[ownerState.color].main, 0.5))
	  }, ownerState.variant === 'contained' && {
	    color: theme.vars ?
	    // this is safe because grey does not change between default light/dark mode
	    theme.vars.palette.text.primary : (_theme$palette$getCon = (_theme$palette = theme.palette).getContrastText) == null ? void 0 : _theme$palette$getCon.call(_theme$palette, theme.palette.grey[300]),
	    backgroundColor: theme.vars ? theme.vars.palette.Button.inheritContainedBg : inheritContainedBackgroundColor,
	    boxShadow: (theme.vars || theme).shadows[2]
	  }, ownerState.variant === 'contained' && ownerState.color !== 'inherit' && {
	    color: (theme.vars || theme).palette[ownerState.color].contrastText,
	    backgroundColor: (theme.vars || theme).palette[ownerState.color].main
	  }, ownerState.color === 'inherit' && {
	    color: 'inherit',
	    borderColor: 'currentColor'
	  }, ownerState.size === 'small' && ownerState.variant === 'text' && {
	    padding: '4px 5px',
	    fontSize: theme.typography.pxToRem(13)
	  }, ownerState.size === 'large' && ownerState.variant === 'text' && {
	    padding: '8px 11px',
	    fontSize: theme.typography.pxToRem(15)
	  }, ownerState.size === 'small' && ownerState.variant === 'outlined' && {
	    padding: '3px 9px',
	    fontSize: theme.typography.pxToRem(13)
	  }, ownerState.size === 'large' && ownerState.variant === 'outlined' && {
	    padding: '7px 21px',
	    fontSize: theme.typography.pxToRem(15)
	  }, ownerState.size === 'small' && ownerState.variant === 'contained' && {
	    padding: '4px 10px',
	    fontSize: theme.typography.pxToRem(13)
	  }, ownerState.size === 'large' && ownerState.variant === 'contained' && {
	    padding: '8px 22px',
	    fontSize: theme.typography.pxToRem(15)
	  }, ownerState.fullWidth && {
	    width: '100%'
	  });
	}, _ref2 => {
	  let {
	    ownerState
	  } = _ref2;
	  return ownerState.disableElevation && {
	    boxShadow: 'none',
	    '&:hover': {
	      boxShadow: 'none'
	    },
	    ["&.".concat(buttonClasses$1.focusVisible)]: {
	      boxShadow: 'none'
	    },
	    '&:active': {
	      boxShadow: 'none'
	    },
	    ["&.".concat(buttonClasses$1.disabled)]: {
	      boxShadow: 'none'
	    }
	  };
	});
	const ButtonStartIcon = styled$1('span', {
	  name: 'MuiButton',
	  slot: 'StartIcon',
	  overridesResolver: (props, styles) => {
	    const {
	      ownerState
	    } = props;
	    return [styles.startIcon, styles["iconSize".concat(capitalize$1(ownerState.size))]];
	  }
	})(_ref3 => {
	  let {
	    ownerState
	  } = _ref3;
	  return _extends$1({
	    display: 'inherit',
	    marginRight: 8,
	    marginLeft: -4
	  }, ownerState.size === 'small' && {
	    marginLeft: -2
	  }, commonIconStyles(ownerState));
	});
	const ButtonEndIcon = styled$1('span', {
	  name: 'MuiButton',
	  slot: 'EndIcon',
	  overridesResolver: (props, styles) => {
	    const {
	      ownerState
	    } = props;
	    return [styles.endIcon, styles["iconSize".concat(capitalize$1(ownerState.size))]];
	  }
	})(_ref4 => {
	  let {
	    ownerState
	  } = _ref4;
	  return _extends$1({
	    display: 'inherit',
	    marginRight: -4,
	    marginLeft: 8
	  }, ownerState.size === 'small' && {
	    marginRight: -2
	  }, commonIconStyles(ownerState));
	});
	const Button = /*#__PURE__*/react.forwardRef(function Button(inProps, ref) {
	  // props priority: `inProps` > `contextProps` > `themeDefaultProps`
	  const contextProps = react.useContext(ButtonGroupContext$1);
	  const buttonGroupButtonContextPositionClassName = react.useContext(ButtonGroupButtonContext$1);
	  const resolvedProps = resolveProps(contextProps, inProps);
	  const props = useDefaultProps({
	    props: resolvedProps,
	    name: 'MuiButton'
	  });
	  const {
	      children,
	      color = 'primary',
	      component = 'button',
	      className,
	      disabled = false,
	      disableElevation = false,
	      disableFocusRipple = false,
	      endIcon: endIconProp,
	      focusVisibleClassName,
	      fullWidth = false,
	      size = 'medium',
	      startIcon: startIconProp,
	      type,
	      variant = 'text'
	    } = props,
	    other = _objectWithoutPropertiesLoose$1(props, _excluded$8);
	  const ownerState = _extends$1({}, props, {
	    color,
	    component,
	    disabled,
	    disableElevation,
	    disableFocusRipple,
	    fullWidth,
	    size,
	    type,
	    variant
	  });
	  const classes = useUtilityClasses$6(ownerState);
	  const startIcon = startIconProp && /*#__PURE__*/jsxRuntime.jsx(ButtonStartIcon, {
	    className: classes.startIcon,
	    ownerState: ownerState,
	    children: startIconProp
	  });
	  const endIcon = endIconProp && /*#__PURE__*/jsxRuntime.jsx(ButtonEndIcon, {
	    className: classes.endIcon,
	    ownerState: ownerState,
	    children: endIconProp
	  });
	  const positionClassName = buttonGroupButtonContextPositionClassName || '';
	  return /*#__PURE__*/jsxRuntime.jsxs(ButtonRoot, _extends$1({
	    ownerState: ownerState,
	    className: clsx(contextProps.className, classes.root, className, positionClassName),
	    component: component,
	    disabled: disabled,
	    focusRipple: !disableFocusRipple,
	    focusVisibleClassName: clsx(classes.focusVisible, focusVisibleClassName),
	    ref: ref,
	    type: type
	  }, other, {
	    classes: classes,
	    children: [startIcon, children, endIcon]
	  }));
	});
	var Button$1 = Button;

	function getButtonGroupUtilityClass(slot) {
	  return generateUtilityClass('MuiButtonGroup', slot);
	}
	const buttonGroupClasses = generateUtilityClasses('MuiButtonGroup', ['root', 'contained', 'outlined', 'text', 'disableElevation', 'disabled', 'firstButton', 'fullWidth', 'vertical', 'grouped', 'groupedHorizontal', 'groupedVertical', 'groupedText', 'groupedTextHorizontal', 'groupedTextVertical', 'groupedTextPrimary', 'groupedTextSecondary', 'groupedOutlined', 'groupedOutlinedHorizontal', 'groupedOutlinedVertical', 'groupedOutlinedPrimary', 'groupedOutlinedSecondary', 'groupedContained', 'groupedContainedHorizontal', 'groupedContainedVertical', 'groupedContainedPrimary', 'groupedContainedSecondary', 'lastButton', 'middleButton']);
	var buttonGroupClasses$1 = buttonGroupClasses;

	const _excluded$7 = ["children", "className", "color", "component", "disabled", "disableElevation", "disableFocusRipple", "disableRipple", "fullWidth", "orientation", "size", "variant"];
	const overridesResolver = (props, styles) => {
	  const {
	    ownerState
	  } = props;
	  return [{
	    ["& .".concat(buttonGroupClasses$1.grouped)]: styles.grouped
	  }, {
	    ["& .".concat(buttonGroupClasses$1.grouped)]: styles["grouped".concat(capitalize$1(ownerState.orientation))]
	  }, {
	    ["& .".concat(buttonGroupClasses$1.grouped)]: styles["grouped".concat(capitalize$1(ownerState.variant))]
	  }, {
	    ["& .".concat(buttonGroupClasses$1.grouped)]: styles["grouped".concat(capitalize$1(ownerState.variant)).concat(capitalize$1(ownerState.orientation))]
	  }, {
	    ["& .".concat(buttonGroupClasses$1.grouped)]: styles["grouped".concat(capitalize$1(ownerState.variant)).concat(capitalize$1(ownerState.color))]
	  }, {
	    ["& .".concat(buttonGroupClasses$1.firstButton)]: styles.firstButton
	  }, {
	    ["& .".concat(buttonGroupClasses$1.lastButton)]: styles.lastButton
	  }, {
	    ["& .".concat(buttonGroupClasses$1.middleButton)]: styles.middleButton
	  }, styles.root, styles[ownerState.variant], ownerState.disableElevation === true && styles.disableElevation, ownerState.fullWidth && styles.fullWidth, ownerState.orientation === 'vertical' && styles.vertical];
	};
	const useUtilityClasses$5 = ownerState => {
	  const {
	    classes,
	    color,
	    disabled,
	    disableElevation,
	    fullWidth,
	    orientation,
	    variant
	  } = ownerState;
	  const slots = {
	    root: ['root', variant, orientation === 'vertical' && 'vertical', fullWidth && 'fullWidth', disableElevation && 'disableElevation'],
	    grouped: ['grouped', "grouped".concat(capitalize$1(orientation)), "grouped".concat(capitalize$1(variant)), "grouped".concat(capitalize$1(variant)).concat(capitalize$1(orientation)), "grouped".concat(capitalize$1(variant)).concat(capitalize$1(color)), disabled && 'disabled'],
	    firstButton: ['firstButton'],
	    lastButton: ['lastButton'],
	    middleButton: ['middleButton']
	  };
	  return composeClasses(slots, getButtonGroupUtilityClass, classes);
	};
	const ButtonGroupRoot = styled$1('div', {
	  name: 'MuiButtonGroup',
	  slot: 'Root',
	  overridesResolver
	})(_ref => {
	  let {
	    theme,
	    ownerState
	  } = _ref;
	  return _extends$1({
	    display: 'inline-flex',
	    borderRadius: (theme.vars || theme).shape.borderRadius
	  }, ownerState.variant === 'contained' && {
	    boxShadow: (theme.vars || theme).shadows[2]
	  }, ownerState.disableElevation && {
	    boxShadow: 'none'
	  }, ownerState.fullWidth && {
	    width: '100%'
	  }, ownerState.orientation === 'vertical' && {
	    flexDirection: 'column'
	  }, {
	    ["& .".concat(buttonGroupClasses$1.grouped)]: _extends$1({
	      minWidth: 40,
	      '&:hover': _extends$1({}, ownerState.variant === 'contained' && {
	        boxShadow: 'none'
	      })
	    }, ownerState.variant === 'contained' && {
	      boxShadow: 'none'
	    }),
	    ["& .".concat(buttonGroupClasses$1.firstButton, ",& .").concat(buttonGroupClasses$1.middleButton)]: _extends$1({}, ownerState.orientation === 'horizontal' && {
	      borderTopRightRadius: 0,
	      borderBottomRightRadius: 0
	    }, ownerState.orientation === 'vertical' && {
	      borderBottomRightRadius: 0,
	      borderBottomLeftRadius: 0
	    }, ownerState.variant === 'text' && ownerState.orientation === 'horizontal' && {
	      borderRight: theme.vars ? "1px solid rgba(".concat(theme.vars.palette.common.onBackgroundChannel, " / 0.23)") : "1px solid ".concat(theme.palette.mode === 'light' ? 'rgba(0, 0, 0, 0.23)' : 'rgba(255, 255, 255, 0.23)'),
	      ["&.".concat(buttonGroupClasses$1.disabled)]: {
	        borderRight: "1px solid ".concat((theme.vars || theme).palette.action.disabled)
	      }
	    }, ownerState.variant === 'text' && ownerState.orientation === 'vertical' && {
	      borderBottom: theme.vars ? "1px solid rgba(".concat(theme.vars.palette.common.onBackgroundChannel, " / 0.23)") : "1px solid ".concat(theme.palette.mode === 'light' ? 'rgba(0, 0, 0, 0.23)' : 'rgba(255, 255, 255, 0.23)'),
	      ["&.".concat(buttonGroupClasses$1.disabled)]: {
	        borderBottom: "1px solid ".concat((theme.vars || theme).palette.action.disabled)
	      }
	    }, ownerState.variant === 'text' && ownerState.color !== 'inherit' && {
	      borderColor: theme.vars ? "rgba(".concat(theme.vars.palette[ownerState.color].mainChannel, " / 0.5)") : colorManipulator.alpha(theme.palette[ownerState.color].main, 0.5)
	    }, ownerState.variant === 'outlined' && ownerState.orientation === 'horizontal' && {
	      borderRightColor: 'transparent'
	    }, ownerState.variant === 'outlined' && ownerState.orientation === 'vertical' && {
	      borderBottomColor: 'transparent'
	    }, ownerState.variant === 'contained' && ownerState.orientation === 'horizontal' && {
	      borderRight: "1px solid ".concat((theme.vars || theme).palette.grey[400]),
	      ["&.".concat(buttonGroupClasses$1.disabled)]: {
	        borderRight: "1px solid ".concat((theme.vars || theme).palette.action.disabled)
	      }
	    }, ownerState.variant === 'contained' && ownerState.orientation === 'vertical' && {
	      borderBottom: "1px solid ".concat((theme.vars || theme).palette.grey[400]),
	      ["&.".concat(buttonGroupClasses$1.disabled)]: {
	        borderBottom: "1px solid ".concat((theme.vars || theme).palette.action.disabled)
	      }
	    }, ownerState.variant === 'contained' && ownerState.color !== 'inherit' && {
	      borderColor: (theme.vars || theme).palette[ownerState.color].dark
	    }, {
	      '&:hover': _extends$1({}, ownerState.variant === 'outlined' && ownerState.orientation === 'horizontal' && {
	        borderRightColor: 'currentColor'
	      }, ownerState.variant === 'outlined' && ownerState.orientation === 'vertical' && {
	        borderBottomColor: 'currentColor'
	      })
	    }),
	    ["& .".concat(buttonGroupClasses$1.lastButton, ",& .").concat(buttonGroupClasses$1.middleButton)]: _extends$1({}, ownerState.orientation === 'horizontal' && {
	      borderTopLeftRadius: 0,
	      borderBottomLeftRadius: 0
	    }, ownerState.orientation === 'vertical' && {
	      borderTopRightRadius: 0,
	      borderTopLeftRadius: 0
	    }, ownerState.variant === 'outlined' && ownerState.orientation === 'horizontal' && {
	      marginLeft: -1
	    }, ownerState.variant === 'outlined' && ownerState.orientation === 'vertical' && {
	      marginTop: -1
	    })
	  });
	});
	const ButtonGroup = /*#__PURE__*/react.forwardRef(function ButtonGroup(inProps, ref) {
	  const props = useDefaultProps({
	    props: inProps,
	    name: 'MuiButtonGroup'
	  });
	  const {
	      children,
	      className,
	      color = 'primary',
	      component = 'div',
	      disabled = false,
	      disableElevation = false,
	      disableFocusRipple = false,
	      disableRipple = false,
	      fullWidth = false,
	      orientation = 'horizontal',
	      size = 'medium',
	      variant = 'outlined'
	    } = props,
	    other = _objectWithoutPropertiesLoose$1(props, _excluded$7);
	  const ownerState = _extends$1({}, props, {
	    color,
	    component,
	    disabled,
	    disableElevation,
	    disableFocusRipple,
	    disableRipple,
	    fullWidth,
	    orientation,
	    size,
	    variant
	  });
	  const classes = useUtilityClasses$5(ownerState);
	  const context = react.useMemo(() => ({
	    className: classes.grouped,
	    color,
	    disabled,
	    disableElevation,
	    disableFocusRipple,
	    disableRipple,
	    fullWidth,
	    size,
	    variant
	  }), [color, disabled, disableElevation, disableFocusRipple, disableRipple, fullWidth, size, variant, classes.grouped]);
	  const validChildren = getValidReactChildren(children);
	  const childrenCount = validChildren.length;
	  const getButtonPositionClassName = index => {
	    const isFirstButton = index === 0;
	    const isLastButton = index === childrenCount - 1;
	    if (isFirstButton && isLastButton) {
	      return '';
	    }
	    if (isFirstButton) {
	      return classes.firstButton;
	    }
	    if (isLastButton) {
	      return classes.lastButton;
	    }
	    return classes.middleButton;
	  };
	  return /*#__PURE__*/jsxRuntime.jsx(ButtonGroupRoot, _extends$1({
	    as: component,
	    role: "group",
	    className: clsx(classes.root, className),
	    ref: ref,
	    ownerState: ownerState
	  }, other, {
	    children: /*#__PURE__*/jsxRuntime.jsx(ButtonGroupContext$1.Provider, {
	      value: context,
	      children: validChildren.map((child, index) => {
	        return /*#__PURE__*/jsxRuntime.jsx(ButtonGroupButtonContext$1.Provider, {
	          value: getButtonPositionClassName(index),
	          children: child
	        }, index);
	      })
	    })
	  }));
	});
	var ButtonGroup$1 = ButtonGroup;

	function getDividerUtilityClass(slot) {
	  return generateUtilityClass('MuiDivider', slot);
	}
	generateUtilityClasses('MuiDivider', ['root', 'absolute', 'fullWidth', 'inset', 'middle', 'flexItem', 'light', 'vertical', 'withChildren', 'withChildrenVertical', 'textAlignRight', 'textAlignLeft', 'wrapper', 'wrapperVertical']);

	const _excluded$6 = ["absolute", "children", "className", "component", "flexItem", "light", "orientation", "role", "textAlign", "variant"];
	const useUtilityClasses$4 = ownerState => {
	  const {
	    absolute,
	    children,
	    classes,
	    flexItem,
	    light,
	    orientation,
	    textAlign,
	    variant
	  } = ownerState;
	  const slots = {
	    root: ['root', absolute && 'absolute', variant, light && 'light', orientation === 'vertical' && 'vertical', flexItem && 'flexItem', children && 'withChildren', children && orientation === 'vertical' && 'withChildrenVertical', textAlign === 'right' && orientation !== 'vertical' && 'textAlignRight', textAlign === 'left' && orientation !== 'vertical' && 'textAlignLeft'],
	    wrapper: ['wrapper', orientation === 'vertical' && 'wrapperVertical']
	  };
	  return composeClasses(slots, getDividerUtilityClass, classes);
	};
	const DividerRoot = styled$1('div', {
	  name: 'MuiDivider',
	  slot: 'Root',
	  overridesResolver: (props, styles) => {
	    const {
	      ownerState
	    } = props;
	    return [styles.root, ownerState.absolute && styles.absolute, styles[ownerState.variant], ownerState.light && styles.light, ownerState.orientation === 'vertical' && styles.vertical, ownerState.flexItem && styles.flexItem, ownerState.children && styles.withChildren, ownerState.children && ownerState.orientation === 'vertical' && styles.withChildrenVertical, ownerState.textAlign === 'right' && ownerState.orientation !== 'vertical' && styles.textAlignRight, ownerState.textAlign === 'left' && ownerState.orientation !== 'vertical' && styles.textAlignLeft];
	  }
	})(_ref => {
	  let {
	    theme,
	    ownerState
	  } = _ref;
	  return _extends$1({
	    margin: 0,
	    // Reset browser default style.
	    flexShrink: 0,
	    borderWidth: 0,
	    borderStyle: 'solid',
	    borderColor: (theme.vars || theme).palette.divider,
	    borderBottomWidth: 'thin'
	  }, ownerState.absolute && {
	    position: 'absolute',
	    bottom: 0,
	    left: 0,
	    width: '100%'
	  }, ownerState.light && {
	    borderColor: theme.vars ? "rgba(".concat(theme.vars.palette.dividerChannel, " / 0.08)") : colorManipulator.alpha(theme.palette.divider, 0.08)
	  }, ownerState.variant === 'inset' && {
	    marginLeft: 72
	  }, ownerState.variant === 'middle' && ownerState.orientation === 'horizontal' && {
	    marginLeft: theme.spacing(2),
	    marginRight: theme.spacing(2)
	  }, ownerState.variant === 'middle' && ownerState.orientation === 'vertical' && {
	    marginTop: theme.spacing(1),
	    marginBottom: theme.spacing(1)
	  }, ownerState.orientation === 'vertical' && {
	    height: '100%',
	    borderBottomWidth: 0,
	    borderRightWidth: 'thin'
	  }, ownerState.flexItem && {
	    alignSelf: 'stretch',
	    height: 'auto'
	  });
	}, _ref2 => {
	  let {
	    ownerState
	  } = _ref2;
	  return _extends$1({}, ownerState.children && {
	    display: 'flex',
	    whiteSpace: 'nowrap',
	    textAlign: 'center',
	    border: 0,
	    borderTopStyle: 'solid',
	    borderLeftStyle: 'solid',
	    '&::before, &::after': {
	      content: '""',
	      alignSelf: 'center'
	    }
	  });
	}, _ref3 => {
	  let {
	    theme,
	    ownerState
	  } = _ref3;
	  return _extends$1({}, ownerState.children && ownerState.orientation !== 'vertical' && {
	    '&::before, &::after': {
	      width: '100%',
	      borderTop: "thin solid ".concat((theme.vars || theme).palette.divider),
	      borderTopStyle: 'inherit'
	    }
	  });
	}, _ref4 => {
	  let {
	    theme,
	    ownerState
	  } = _ref4;
	  return _extends$1({}, ownerState.children && ownerState.orientation === 'vertical' && {
	    flexDirection: 'column',
	    '&::before, &::after': {
	      height: '100%',
	      borderLeft: "thin solid ".concat((theme.vars || theme).palette.divider),
	      borderLeftStyle: 'inherit'
	    }
	  });
	}, _ref5 => {
	  let {
	    ownerState
	  } = _ref5;
	  return _extends$1({}, ownerState.textAlign === 'right' && ownerState.orientation !== 'vertical' && {
	    '&::before': {
	      width: '90%'
	    },
	    '&::after': {
	      width: '10%'
	    }
	  }, ownerState.textAlign === 'left' && ownerState.orientation !== 'vertical' && {
	    '&::before': {
	      width: '10%'
	    },
	    '&::after': {
	      width: '90%'
	    }
	  });
	});
	const DividerWrapper = styled$1('span', {
	  name: 'MuiDivider',
	  slot: 'Wrapper',
	  overridesResolver: (props, styles) => {
	    const {
	      ownerState
	    } = props;
	    return [styles.wrapper, ownerState.orientation === 'vertical' && styles.wrapperVertical];
	  }
	})(_ref6 => {
	  let {
	    theme,
	    ownerState
	  } = _ref6;
	  return _extends$1({
	    display: 'inline-block',
	    paddingLeft: "calc(".concat(theme.spacing(1), " * 1.2)"),
	    paddingRight: "calc(".concat(theme.spacing(1), " * 1.2)")
	  }, ownerState.orientation === 'vertical' && {
	    paddingTop: "calc(".concat(theme.spacing(1), " * 1.2)"),
	    paddingBottom: "calc(".concat(theme.spacing(1), " * 1.2)")
	  });
	});
	const Divider = /*#__PURE__*/react.forwardRef(function Divider(inProps, ref) {
	  const props = useDefaultProps({
	    props: inProps,
	    name: 'MuiDivider'
	  });
	  const {
	      absolute = false,
	      children,
	      className,
	      component = children ? 'div' : 'hr',
	      flexItem = false,
	      light = false,
	      orientation = 'horizontal',
	      role = component !== 'hr' ? 'separator' : undefined,
	      textAlign = 'center',
	      variant = 'fullWidth'
	    } = props,
	    other = _objectWithoutPropertiesLoose$1(props, _excluded$6);
	  const ownerState = _extends$1({}, props, {
	    absolute,
	    component,
	    flexItem,
	    light,
	    orientation,
	    role,
	    textAlign,
	    variant
	  });
	  const classes = useUtilityClasses$4(ownerState);
	  return /*#__PURE__*/jsxRuntime.jsx(DividerRoot, _extends$1({
	    as: component,
	    className: clsx(classes.root, className),
	    role: role,
	    ref: ref,
	    ownerState: ownerState
	  }, other, {
	    children: children ? /*#__PURE__*/jsxRuntime.jsx(DividerWrapper, {
	      className: classes.wrapper,
	      ownerState: ownerState,
	      children: children
	    }) : null
	  }));
	});

	/**
	 * The following flag is used to ensure that this component isn't tabbable i.e.
	 * does not get highlight/focus inside of MUI List.
	 */
	Divider.muiSkipListHighlight = true;
	var Divider$1 = Divider;

	const Stack = createStack({
	  createStyledComponent: styled$1('div', {
	    name: 'MuiStack',
	    slot: 'Root',
	    overridesResolver: (props, styles) => styles.root
	  }),
	  useThemeProps: inProps => useDefaultProps({
	    props: inProps,
	    name: 'MuiStack'
	  })
	});
	var Stack$1 = Stack;

	function areArraysEqual(array1, array2) {
	  let itemComparer = arguments.length > 2 && arguments[2] !== undefined ? arguments[2] : (a, b) => a === b;
	  return array1.length === array2.length && array1.every((value, index) => itemComparer(value, array2[index]));
	}

	const INTENTIONAL_DRAG_COUNT_THRESHOLD = 2;
	function asc(a, b) {
	  return a - b;
	}
	function findClosest(values, currentValue) {
	  var _values$reduce;
	  const {
	    index: closestIndex
	  } = (_values$reduce = values.reduce((acc, value, index) => {
	    const distance = Math.abs(currentValue - value);
	    if (acc === null || distance < acc.distance || distance === acc.distance) {
	      return {
	        distance,
	        index
	      };
	    }
	    return acc;
	  }, null)) != null ? _values$reduce : {};
	  return closestIndex;
	}
	function trackFinger(event, touchId) {
	  // The event is TouchEvent
	  if (touchId.current !== undefined && event.changedTouches) {
	    const touchEvent = event;
	    for (let i = 0; i < touchEvent.changedTouches.length; i += 1) {
	      const touch = touchEvent.changedTouches[i];
	      if (touch.identifier === touchId.current) {
	        return {
	          x: touch.clientX,
	          y: touch.clientY
	        };
	      }
	    }
	    return false;
	  }

	  // The event is MouseEvent
	  return {
	    x: event.clientX,
	    y: event.clientY
	  };
	}
	function valueToPercent(value, min, max) {
	  return (value - min) * 100 / (max - min);
	}
	function percentToValue(percent, min, max) {
	  return (max - min) * percent + min;
	}
	function getDecimalPrecision(num) {
	  // This handles the case when num is very small (0.00000001), js will turn this into 1e-8.
	  // When num is bigger than 1 or less than -1 it won't get converted to this notation so it's fine.
	  if (Math.abs(num) < 1) {
	    const parts = num.toExponential().split('e-');
	    const matissaDecimalPart = parts[0].split('.')[1];
	    return (matissaDecimalPart ? matissaDecimalPart.length : 0) + parseInt(parts[1], 10);
	  }
	  const decimalPart = num.toString().split('.')[1];
	  return decimalPart ? decimalPart.length : 0;
	}
	function roundValueToStep(value, step, min) {
	  const nearest = Math.round((value - min) / step) * step + min;
	  return Number(nearest.toFixed(getDecimalPrecision(step)));
	}
	function setValueIndex(_ref) {
	  let {
	    values,
	    newValue,
	    index
	  } = _ref;
	  const output = values.slice();
	  output[index] = newValue;
	  return output.sort(asc);
	}
	function focusThumb(_ref2) {
	  let {
	    sliderRef,
	    activeIndex,
	    setActive
	  } = _ref2;
	  var _sliderRef$current, _doc$activeElement;
	  const doc = ownerDocument(sliderRef.current);
	  if (!((_sliderRef$current = sliderRef.current) != null && _sliderRef$current.contains(doc.activeElement)) || Number(doc == null || (_doc$activeElement = doc.activeElement) == null ? void 0 : _doc$activeElement.getAttribute('data-index')) !== activeIndex) {
	    var _sliderRef$current2;
	    (_sliderRef$current2 = sliderRef.current) == null || _sliderRef$current2.querySelector("[type=\"range\"][data-index=\"".concat(activeIndex, "\"]")).focus();
	  }
	  if (setActive) {
	    setActive(activeIndex);
	  }
	}
	function areValuesEqual(newValue, oldValue) {
	  if (typeof newValue === 'number' && typeof oldValue === 'number') {
	    return newValue === oldValue;
	  }
	  if (typeof newValue === 'object' && typeof oldValue === 'object') {
	    return areArraysEqual(newValue, oldValue);
	  }
	  return false;
	}
	const axisProps = {
	  horizontal: {
	    offset: percent => ({
	      left: "".concat(percent, "%")
	    }),
	    leap: percent => ({
	      width: "".concat(percent, "%")
	    })
	  },
	  'horizontal-reverse': {
	    offset: percent => ({
	      right: "".concat(percent, "%")
	    }),
	    leap: percent => ({
	      width: "".concat(percent, "%")
	    })
	  },
	  vertical: {
	    offset: percent => ({
	      bottom: "".concat(percent, "%")
	    }),
	    leap: percent => ({
	      height: "".concat(percent, "%")
	    })
	  }
	};
	const Identity$1 = x => x;

	// TODO: remove support for Safari < 13.
	// https://caniuse.com/#search=touch-action
	//
	// Safari, on iOS, supports touch action since v13.
	// Over 80% of the iOS phones are compatible
	// in August 2020.
	// Utilizing the CSS.supports method to check if touch-action is supported.
	// Since CSS.supports is supported on all but Edge@12 and IE and touch-action
	// is supported on both Edge@12 and IE if CSS.supports is not available that means that
	// touch-action will be supported
	let cachedSupportsTouchActionNone;
	function doesSupportTouchActionNone() {
	  if (cachedSupportsTouchActionNone === undefined) {
	    if (typeof CSS !== 'undefined' && typeof CSS.supports === 'function') {
	      cachedSupportsTouchActionNone = CSS.supports('touch-action', 'none');
	    } else {
	      cachedSupportsTouchActionNone = true;
	    }
	  }
	  return cachedSupportsTouchActionNone;
	}
	/**
	 *
	 * Demos:
	 *
	 * - [Slider](https://mui.com/base-ui/react-slider/#hook)
	 *
	 * API:
	 *
	 * - [useSlider API](https://mui.com/base-ui/react-slider/hooks-api/#use-slider)
	 */
	function useSlider(parameters) {
	  const {
	    'aria-labelledby': ariaLabelledby,
	    defaultValue,
	    disabled = false,
	    disableSwap = false,
	    isRtl = false,
	    marks: marksProp = false,
	    max = 100,
	    min = 0,
	    name,
	    onChange,
	    onChangeCommitted,
	    orientation = 'horizontal',
	    rootRef: ref,
	    scale = Identity$1,
	    step = 1,
	    shiftStep = 10,
	    tabIndex,
	    value: valueProp
	  } = parameters;
	  const touchId = react.useRef(undefined);
	  // We can't use the :active browser pseudo-classes.
	  // - The active state isn't triggered when clicking on the rail.
	  // - The active state isn't transferred when inversing a range slider.
	  const [active, setActive] = react.useState(-1);
	  const [open, setOpen] = react.useState(-1);
	  const [dragging, setDragging] = react.useState(false);
	  const moveCount = react.useRef(0);
	  const [valueDerived, setValueState] = useControlled({
	    controlled: valueProp,
	    default: defaultValue != null ? defaultValue : min,
	    name: 'Slider'
	  });
	  const handleChange = onChange && ((event, value, thumbIndex) => {
	    // Redefine target to allow name and value to be read.
	    // This allows seamless integration with the most popular form libraries.
	    // https://github.com/mui/material-ui/issues/13485#issuecomment-676048492
	    // Clone the event to not override `target` of the original event.
	    const nativeEvent = event.nativeEvent || event;
	    // @ts-ignore The nativeEvent is function, not object
	    const clonedEvent = new nativeEvent.constructor(nativeEvent.type, nativeEvent);
	    Object.defineProperty(clonedEvent, 'target', {
	      writable: true,
	      value: {
	        value,
	        name
	      }
	    });
	    onChange(clonedEvent, value, thumbIndex);
	  });
	  const range = Array.isArray(valueDerived);
	  let values = range ? valueDerived.slice().sort(asc) : [valueDerived];
	  values = values.map(value => value == null ? min : clamp$2(value, min, max));
	  const marks = marksProp === true && step !== null ? [...Array(Math.floor((max - min) / step) + 1)].map((_, index) => ({
	    value: min + step * index
	  })) : marksProp || [];
	  const marksValues = marks.map(mark => mark.value);
	  const {
	    isFocusVisibleRef,
	    onBlur: handleBlurVisible,
	    onFocus: handleFocusVisible,
	    ref: focusVisibleRef
	  } = useIsFocusVisible();
	  const [focusedThumbIndex, setFocusedThumbIndex] = react.useState(-1);
	  const sliderRef = react.useRef(null);
	  const handleFocusRef = useForkRef(focusVisibleRef, sliderRef);
	  const handleRef = useForkRef(ref, handleFocusRef);
	  const createHandleHiddenInputFocus = otherHandlers => event => {
	    var _otherHandlers$onFocu;
	    const index = Number(event.currentTarget.getAttribute('data-index'));
	    handleFocusVisible(event);
	    if (isFocusVisibleRef.current === true) {
	      setFocusedThumbIndex(index);
	    }
	    setOpen(index);
	    otherHandlers == null || (_otherHandlers$onFocu = otherHandlers.onFocus) == null || _otherHandlers$onFocu.call(otherHandlers, event);
	  };
	  const createHandleHiddenInputBlur = otherHandlers => event => {
	    var _otherHandlers$onBlur;
	    handleBlurVisible(event);
	    if (isFocusVisibleRef.current === false) {
	      setFocusedThumbIndex(-1);
	    }
	    setOpen(-1);
	    otherHandlers == null || (_otherHandlers$onBlur = otherHandlers.onBlur) == null || _otherHandlers$onBlur.call(otherHandlers, event);
	  };
	  const changeValue = (event, valueInput) => {
	    const index = Number(event.currentTarget.getAttribute('data-index'));
	    const value = values[index];
	    const marksIndex = marksValues.indexOf(value);
	    let newValue = valueInput;
	    if (marks && step == null) {
	      const maxMarksValue = marksValues[marksValues.length - 1];
	      if (newValue > maxMarksValue) {
	        newValue = maxMarksValue;
	      } else if (newValue < marksValues[0]) {
	        newValue = marksValues[0];
	      } else {
	        newValue = newValue < value ? marksValues[marksIndex - 1] : marksValues[marksIndex + 1];
	      }
	    }
	    newValue = clamp$2(newValue, min, max);
	    if (range) {
	      // Bound the new value to the thumb's neighbours.
	      if (disableSwap) {
	        newValue = clamp$2(newValue, values[index - 1] || -Infinity, values[index + 1] || Infinity);
	      }
	      const previousValue = newValue;
	      newValue = setValueIndex({
	        values,
	        newValue,
	        index
	      });
	      let activeIndex = index;

	      // Potentially swap the index if needed.
	      if (!disableSwap) {
	        activeIndex = newValue.indexOf(previousValue);
	      }
	      focusThumb({
	        sliderRef,
	        activeIndex
	      });
	    }
	    setValueState(newValue);
	    setFocusedThumbIndex(index);
	    if (handleChange && !areValuesEqual(newValue, valueDerived)) {
	      handleChange(event, newValue, index);
	    }
	    if (onChangeCommitted) {
	      onChangeCommitted(event, newValue);
	    }
	  };
	  const createHandleHiddenInputKeyDown = otherHandlers => event => {
	    var _otherHandlers$onKeyD;
	    // The Shift + Up/Down keyboard shortcuts for moving the slider makes sense to be supported
	    // only if the step is defined. If the step is null, this means tha the marks are used for specifying the valid values.
	    if (step !== null) {
	      const index = Number(event.currentTarget.getAttribute('data-index'));
	      const value = values[index];
	      let newValue = null;
	      if ((event.key === 'ArrowLeft' || event.key === 'ArrowDown') && event.shiftKey || event.key === 'PageDown') {
	        newValue = Math.max(value - shiftStep, min);
	      } else if ((event.key === 'ArrowRight' || event.key === 'ArrowUp') && event.shiftKey || event.key === 'PageUp') {
	        newValue = Math.min(value + shiftStep, max);
	      }
	      if (newValue !== null) {
	        changeValue(event, newValue);
	        event.preventDefault();
	      }
	    }
	    otherHandlers == null || (_otherHandlers$onKeyD = otherHandlers.onKeyDown) == null || _otherHandlers$onKeyD.call(otherHandlers, event);
	  };
	  useEnhancedEffect$1(() => {
	    if (disabled && sliderRef.current.contains(document.activeElement)) {
	      var _document$activeEleme;
	      // This is necessary because Firefox and Safari will keep focus
	      // on a disabled element:
	      // https://codesandbox.io/p/sandbox/mui-pr-22247-forked-h151h?file=/src/App.js
	      // @ts-ignore
	      (_document$activeEleme = document.activeElement) == null || _document$activeEleme.blur();
	    }
	  }, [disabled]);
	  if (disabled && active !== -1) {
	    setActive(-1);
	  }
	  if (disabled && focusedThumbIndex !== -1) {
	    setFocusedThumbIndex(-1);
	  }
	  const createHandleHiddenInputChange = otherHandlers => event => {
	    var _otherHandlers$onChan;
	    (_otherHandlers$onChan = otherHandlers.onChange) == null || _otherHandlers$onChan.call(otherHandlers, event);
	    // @ts-ignore
	    changeValue(event, event.target.valueAsNumber);
	  };
	  const previousIndex = react.useRef(undefined);
	  let axis = orientation;
	  if (isRtl && orientation === 'horizontal') {
	    axis += '-reverse';
	  }
	  const getFingerNewValue = _ref3 => {
	    let {
	      finger,
	      move = false
	    } = _ref3;
	    const {
	      current: slider
	    } = sliderRef;
	    const {
	      width,
	      height,
	      bottom,
	      left
	    } = slider.getBoundingClientRect();
	    let percent;
	    if (axis.indexOf('vertical') === 0) {
	      percent = (bottom - finger.y) / height;
	    } else {
	      percent = (finger.x - left) / width;
	    }
	    if (axis.indexOf('-reverse') !== -1) {
	      percent = 1 - percent;
	    }
	    let newValue;
	    newValue = percentToValue(percent, min, max);
	    if (step) {
	      newValue = roundValueToStep(newValue, step, min);
	    } else {
	      const closestIndex = findClosest(marksValues, newValue);
	      newValue = marksValues[closestIndex];
	    }
	    newValue = clamp$2(newValue, min, max);
	    let activeIndex = 0;
	    if (range) {
	      if (!move) {
	        activeIndex = findClosest(values, newValue);
	      } else {
	        activeIndex = previousIndex.current;
	      }

	      // Bound the new value to the thumb's neighbours.
	      if (disableSwap) {
	        newValue = clamp$2(newValue, values[activeIndex - 1] || -Infinity, values[activeIndex + 1] || Infinity);
	      }
	      const previousValue = newValue;
	      newValue = setValueIndex({
	        values,
	        newValue,
	        index: activeIndex
	      });

	      // Potentially swap the index if needed.
	      if (!(disableSwap && move)) {
	        activeIndex = newValue.indexOf(previousValue);
	        previousIndex.current = activeIndex;
	      }
	    }
	    return {
	      newValue,
	      activeIndex
	    };
	  };
	  const handleTouchMove = useEventCallback(nativeEvent => {
	    const finger = trackFinger(nativeEvent, touchId);
	    if (!finger) {
	      return;
	    }
	    moveCount.current += 1;

	    // Cancel move in case some other element consumed a mouseup event and it was not fired.
	    // @ts-ignore buttons doesn't not exists on touch event
	    if (nativeEvent.type === 'mousemove' && nativeEvent.buttons === 0) {
	      // eslint-disable-next-line @typescript-eslint/no-use-before-define
	      handleTouchEnd(nativeEvent);
	      return;
	    }
	    const {
	      newValue,
	      activeIndex
	    } = getFingerNewValue({
	      finger,
	      move: true
	    });
	    focusThumb({
	      sliderRef,
	      activeIndex,
	      setActive
	    });
	    setValueState(newValue);
	    if (!dragging && moveCount.current > INTENTIONAL_DRAG_COUNT_THRESHOLD) {
	      setDragging(true);
	    }
	    if (handleChange && !areValuesEqual(newValue, valueDerived)) {
	      handleChange(nativeEvent, newValue, activeIndex);
	    }
	  });
	  const handleTouchEnd = useEventCallback(nativeEvent => {
	    const finger = trackFinger(nativeEvent, touchId);
	    setDragging(false);
	    if (!finger) {
	      return;
	    }
	    const {
	      newValue
	    } = getFingerNewValue({
	      finger,
	      move: true
	    });
	    setActive(-1);
	    if (nativeEvent.type === 'touchend') {
	      setOpen(-1);
	    }
	    if (onChangeCommitted) {
	      onChangeCommitted(nativeEvent, newValue);
	    }
	    touchId.current = undefined;

	    // eslint-disable-next-line @typescript-eslint/no-use-before-define
	    stopListening();
	  });
	  const handleTouchStart = useEventCallback(nativeEvent => {
	    if (disabled) {
	      return;
	    }
	    // If touch-action: none; is not supported we need to prevent the scroll manually.
	    if (!doesSupportTouchActionNone()) {
	      nativeEvent.preventDefault();
	    }
	    const touch = nativeEvent.changedTouches[0];
	    if (touch != null) {
	      // A number that uniquely identifies the current finger in the touch session.
	      touchId.current = touch.identifier;
	    }
	    const finger = trackFinger(nativeEvent, touchId);
	    if (finger !== false) {
	      const {
	        newValue,
	        activeIndex
	      } = getFingerNewValue({
	        finger
	      });
	      focusThumb({
	        sliderRef,
	        activeIndex,
	        setActive
	      });
	      setValueState(newValue);
	      if (handleChange && !areValuesEqual(newValue, valueDerived)) {
	        handleChange(nativeEvent, newValue, activeIndex);
	      }
	    }
	    moveCount.current = 0;
	    const doc = ownerDocument(sliderRef.current);
	    doc.addEventListener('touchmove', handleTouchMove, {
	      passive: true
	    });
	    doc.addEventListener('touchend', handleTouchEnd, {
	      passive: true
	    });
	  });
	  const stopListening = react.useCallback(() => {
	    const doc = ownerDocument(sliderRef.current);
	    doc.removeEventListener('mousemove', handleTouchMove);
	    doc.removeEventListener('mouseup', handleTouchEnd);
	    doc.removeEventListener('touchmove', handleTouchMove);
	    doc.removeEventListener('touchend', handleTouchEnd);
	  }, [handleTouchEnd, handleTouchMove]);
	  react.useEffect(() => {
	    const {
	      current: slider
	    } = sliderRef;
	    slider.addEventListener('touchstart', handleTouchStart, {
	      passive: doesSupportTouchActionNone()
	    });
	    return () => {
	      slider.removeEventListener('touchstart', handleTouchStart);
	      stopListening();
	    };
	  }, [stopListening, handleTouchStart]);
	  react.useEffect(() => {
	    if (disabled) {
	      stopListening();
	    }
	  }, [disabled, stopListening]);
	  const createHandleMouseDown = otherHandlers => event => {
	    var _otherHandlers$onMous;
	    (_otherHandlers$onMous = otherHandlers.onMouseDown) == null || _otherHandlers$onMous.call(otherHandlers, event);
	    if (disabled) {
	      return;
	    }
	    if (event.defaultPrevented) {
	      return;
	    }

	    // Only handle left clicks
	    if (event.button !== 0) {
	      return;
	    }

	    // Avoid text selection
	    event.preventDefault();
	    const finger = trackFinger(event, touchId);
	    if (finger !== false) {
	      const {
	        newValue,
	        activeIndex
	      } = getFingerNewValue({
	        finger
	      });
	      focusThumb({
	        sliderRef,
	        activeIndex,
	        setActive
	      });
	      setValueState(newValue);
	      if (handleChange && !areValuesEqual(newValue, valueDerived)) {
	        handleChange(event, newValue, activeIndex);
	      }
	    }
	    moveCount.current = 0;
	    const doc = ownerDocument(sliderRef.current);
	    doc.addEventListener('mousemove', handleTouchMove, {
	      passive: true
	    });
	    doc.addEventListener('mouseup', handleTouchEnd);
	  };
	  const trackOffset = valueToPercent(range ? values[0] : min, min, max);
	  const trackLeap = valueToPercent(values[values.length - 1], min, max) - trackOffset;
	  const getRootProps = function () {
	    let externalProps = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : {};
	    const externalHandlers = extractEventHandlers(externalProps);
	    const ownEventHandlers = {
	      onMouseDown: createHandleMouseDown(externalHandlers || {})
	    };
	    const mergedEventHandlers = _extends$1({}, externalHandlers, ownEventHandlers);
	    return _extends$1({}, externalProps, {
	      ref: handleRef
	    }, mergedEventHandlers);
	  };
	  const createHandleMouseOver = otherHandlers => event => {
	    var _otherHandlers$onMous2;
	    (_otherHandlers$onMous2 = otherHandlers.onMouseOver) == null || _otherHandlers$onMous2.call(otherHandlers, event);
	    const index = Number(event.currentTarget.getAttribute('data-index'));
	    setOpen(index);
	  };
	  const createHandleMouseLeave = otherHandlers => event => {
	    var _otherHandlers$onMous3;
	    (_otherHandlers$onMous3 = otherHandlers.onMouseLeave) == null || _otherHandlers$onMous3.call(otherHandlers, event);
	    setOpen(-1);
	  };
	  const getThumbProps = function () {
	    let externalProps = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : {};
	    const externalHandlers = extractEventHandlers(externalProps);
	    const ownEventHandlers = {
	      onMouseOver: createHandleMouseOver(externalHandlers || {}),
	      onMouseLeave: createHandleMouseLeave(externalHandlers || {})
	    };
	    return _extends$1({}, externalProps, externalHandlers, ownEventHandlers);
	  };
	  const getThumbStyle = index => {
	    return {
	      // So the non active thumb doesn't show its label on hover.
	      pointerEvents: active !== -1 && active !== index ? 'none' : undefined
	    };
	  };
	  const getHiddenInputProps = function () {
	    let externalProps = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : {};
	    var _parameters$step;
	    const externalHandlers = extractEventHandlers(externalProps);
	    const ownEventHandlers = {
	      onChange: createHandleHiddenInputChange(externalHandlers || {}),
	      onFocus: createHandleHiddenInputFocus(externalHandlers || {}),
	      onBlur: createHandleHiddenInputBlur(externalHandlers || {}),
	      onKeyDown: createHandleHiddenInputKeyDown(externalHandlers || {})
	    };
	    const mergedEventHandlers = _extends$1({}, externalHandlers, ownEventHandlers);
	    return _extends$1({
	      tabIndex,
	      'aria-labelledby': ariaLabelledby,
	      'aria-orientation': orientation,
	      'aria-valuemax': scale(max),
	      'aria-valuemin': scale(min),
	      name,
	      type: 'range',
	      min: parameters.min,
	      max: parameters.max,
	      step: parameters.step === null && parameters.marks ? 'any' : (_parameters$step = parameters.step) != null ? _parameters$step : undefined,
	      disabled
	    }, externalProps, mergedEventHandlers, {
	      style: _extends$1({}, visuallyHidden$1, {
	        direction: isRtl ? 'rtl' : 'ltr',
	        // So that VoiceOver's focus indicator matches the thumb's dimensions
	        width: '100%',
	        height: '100%'
	      })
	    });
	  };
	  return {
	    active,
	    axis: axis,
	    axisProps,
	    dragging,
	    focusedThumbIndex,
	    getHiddenInputProps,
	    getRootProps,
	    getThumbProps,
	    marks: marks,
	    open,
	    range,
	    rootRef: handleRef,
	    trackLeap,
	    trackOffset,
	    values,
	    getThumbStyle
	  };
	}

	const shouldSpreadAdditionalProps = Slot => {
	  return !Slot || !isHostComponent(Slot);
	};
	var shouldSpreadAdditionalProps$1 = shouldSpreadAdditionalProps;

	function getSliderUtilityClass(slot) {
	  return generateUtilityClass('MuiSlider', slot);
	}
	const sliderClasses = generateUtilityClasses('MuiSlider', ['root', 'active', 'colorPrimary', 'colorSecondary', 'colorError', 'colorInfo', 'colorSuccess', 'colorWarning', 'disabled', 'dragging', 'focusVisible', 'mark', 'markActive', 'marked', 'markLabel', 'markLabelActive', 'rail', 'sizeSmall', 'thumb', 'thumbColorPrimary', 'thumbColorSecondary', 'thumbColorError', 'thumbColorSuccess', 'thumbColorInfo', 'thumbColorWarning', 'track', 'trackInverted', 'trackFalse', 'thumbSizeSmall', 'valueLabel', 'valueLabelOpen', 'valueLabelCircle', 'valueLabelLabel', 'vertical']);
	var sliderClasses$1 = sliderClasses;

	const useValueLabelClasses = props => {
	  const {
	    open
	  } = props;
	  const utilityClasses = {
	    offset: clsx(open && sliderClasses$1.valueLabelOpen),
	    circle: sliderClasses$1.valueLabelCircle,
	    label: sliderClasses$1.valueLabelLabel
	  };
	  return utilityClasses;
	};

	/**
	 * @ignore - internal component.
	 */
	function SliderValueLabel$1(props) {
	  const {
	    children,
	    className,
	    value
	  } = props;
	  const classes = useValueLabelClasses(props);
	  if (!children) {
	    return null;
	  }
	  return /*#__PURE__*/react.cloneElement(children, {
	    className: clsx(children.props.className)
	  }, /*#__PURE__*/jsxRuntime.jsxs(react.Fragment, {
	    children: [children.props.children, /*#__PURE__*/jsxRuntime.jsx("span", {
	      className: clsx(classes.offset, className),
	      "aria-hidden": true,
	      children: /*#__PURE__*/jsxRuntime.jsx("span", {
	        className: classes.circle,
	        children: /*#__PURE__*/jsxRuntime.jsx("span", {
	          className: classes.label,
	          children: value
	        })
	      })
	    })]
	  }));
	}

	const _excluded$5 = ["aria-label", "aria-valuetext", "aria-labelledby", "component", "components", "componentsProps", "color", "classes", "className", "disableSwap", "disabled", "getAriaLabel", "getAriaValueText", "marks", "max", "min", "name", "onChange", "onChangeCommitted", "orientation", "shiftStep", "size", "step", "scale", "slotProps", "slots", "tabIndex", "track", "value", "valueLabelDisplay", "valueLabelFormat"];
	function Identity(x) {
	  return x;
	}
	const SliderRoot = styled$1('span', {
	  name: 'MuiSlider',
	  slot: 'Root',
	  overridesResolver: (props, styles) => {
	    const {
	      ownerState
	    } = props;
	    return [styles.root, styles["color".concat(capitalize$1(ownerState.color))], ownerState.size !== 'medium' && styles["size".concat(capitalize$1(ownerState.size))], ownerState.marked && styles.marked, ownerState.orientation === 'vertical' && styles.vertical, ownerState.track === 'inverted' && styles.trackInverted, ownerState.track === false && styles.trackFalse];
	  }
	})(_ref9 => {
	  let {
	    theme
	  } = _ref9;
	  var _theme$vars;
	  return {
	    borderRadius: 12,
	    boxSizing: 'content-box',
	    display: 'inline-block',
	    position: 'relative',
	    cursor: 'pointer',
	    touchAction: 'none',
	    WebkitTapHighlightColor: 'transparent',
	    '@media print': {
	      colorAdjust: 'exact'
	    },
	    ["&.".concat(sliderClasses$1.disabled)]: {
	      pointerEvents: 'none',
	      cursor: 'default',
	      color: (theme.vars || theme).palette.grey[400]
	    },
	    ["&.".concat(sliderClasses$1.dragging)]: {
	      ["& .".concat(sliderClasses$1.thumb, ", & .").concat(sliderClasses$1.track)]: {
	        transition: 'none'
	      }
	    },
	    variants: [...Object.keys(((_theme$vars = theme.vars) != null ? _theme$vars : theme).palette).filter(key => {
	      var _theme$vars2;
	      return ((_theme$vars2 = theme.vars) != null ? _theme$vars2 : theme).palette[key].main;
	    }).map(color => ({
	      props: {
	        color
	      },
	      style: {
	        color: (theme.vars || theme).palette[color].main
	      }
	    })), {
	      props: {
	        orientation: 'horizontal'
	      },
	      style: {
	        height: 4,
	        width: '100%',
	        padding: '13px 0',
	        // The primary input mechanism of the device includes a pointing device of limited accuracy.
	        '@media (pointer: coarse)': {
	          // Reach 42px touch target, about ~8mm on screen.
	          padding: '20px 0'
	        }
	      }
	    }, {
	      props: {
	        orientation: 'horizontal',
	        size: 'small'
	      },
	      style: {
	        height: 2
	      }
	    }, {
	      props: {
	        orientation: 'horizontal',
	        marked: true
	      },
	      style: {
	        marginBottom: 20
	      }
	    }, {
	      props: {
	        orientation: 'vertical'
	      },
	      style: {
	        height: '100%',
	        width: 4,
	        padding: '0 13px',
	        // The primary input mechanism of the device includes a pointing device of limited accuracy.
	        '@media (pointer: coarse)': {
	          // Reach 42px touch target, about ~8mm on screen.
	          padding: '0 20px'
	        }
	      }
	    }, {
	      props: {
	        orientation: 'vertical',
	        size: 'small'
	      },
	      style: {
	        width: 2
	      }
	    }, {
	      props: {
	        orientation: 'vertical',
	        marked: true
	      },
	      style: {
	        marginRight: 44
	      }
	    }]
	  };
	});
	const SliderRail = styled$1('span', {
	  name: 'MuiSlider',
	  slot: 'Rail',
	  overridesResolver: (props, styles) => styles.rail
	})({
	  display: 'block',
	  position: 'absolute',
	  borderRadius: 'inherit',
	  backgroundColor: 'currentColor',
	  opacity: 0.38,
	  variants: [{
	    props: {
	      orientation: 'horizontal'
	    },
	    style: {
	      width: '100%',
	      height: 'inherit',
	      top: '50%',
	      transform: 'translateY(-50%)'
	    }
	  }, {
	    props: {
	      orientation: 'vertical'
	    },
	    style: {
	      height: '100%',
	      width: 'inherit',
	      left: '50%',
	      transform: 'translateX(-50%)'
	    }
	  }, {
	    props: {
	      track: 'inverted'
	    },
	    style: {
	      opacity: 1
	    }
	  }]
	});
	const SliderTrack = styled$1('span', {
	  name: 'MuiSlider',
	  slot: 'Track',
	  overridesResolver: (props, styles) => styles.track
	})(_ref0 => {
	  let {
	    theme
	  } = _ref0;
	  var _theme$vars3;
	  return {
	    display: 'block',
	    position: 'absolute',
	    borderRadius: 'inherit',
	    border: '1px solid currentColor',
	    backgroundColor: 'currentColor',
	    transition: theme.transitions.create(['left', 'width', 'bottom', 'height'], {
	      duration: theme.transitions.duration.shortest
	    }),
	    variants: [{
	      props: {
	        size: 'small'
	      },
	      style: {
	        border: 'none'
	      }
	    }, {
	      props: {
	        orientation: 'horizontal'
	      },
	      style: {
	        height: 'inherit',
	        top: '50%',
	        transform: 'translateY(-50%)'
	      }
	    }, {
	      props: {
	        orientation: 'vertical'
	      },
	      style: {
	        width: 'inherit',
	        left: '50%',
	        transform: 'translateX(-50%)'
	      }
	    }, {
	      props: {
	        track: false
	      },
	      style: {
	        display: 'none'
	      }
	    }, ...Object.keys(((_theme$vars3 = theme.vars) != null ? _theme$vars3 : theme).palette).filter(key => {
	      var _theme$vars4;
	      return ((_theme$vars4 = theme.vars) != null ? _theme$vars4 : theme).palette[key].main;
	    }).map(color => ({
	      props: {
	        color,
	        track: 'inverted'
	      },
	      style: _extends$1({}, theme.vars ? {
	        backgroundColor: theme.vars.palette.Slider["".concat(color, "Track")],
	        borderColor: theme.vars.palette.Slider["".concat(color, "Track")]
	      } : _extends$1({
	        backgroundColor: colorManipulator.lighten(theme.palette[color].main, 0.62),
	        borderColor: colorManipulator.lighten(theme.palette[color].main, 0.62)
	      }, theme.applyStyles('dark', {
	        backgroundColor: colorManipulator.darken(theme.palette[color].main, 0.5)
	      }), theme.applyStyles('dark', {
	        borderColor: colorManipulator.darken(theme.palette[color].main, 0.5)
	      })))
	    }))]
	  };
	});
	const SliderThumb = styled$1('span', {
	  name: 'MuiSlider',
	  slot: 'Thumb',
	  overridesResolver: (props, styles) => {
	    const {
	      ownerState
	    } = props;
	    return [styles.thumb, styles["thumbColor".concat(capitalize$1(ownerState.color))], ownerState.size !== 'medium' && styles["thumbSize".concat(capitalize$1(ownerState.size))]];
	  }
	})(_ref1 => {
	  let {
	    theme
	  } = _ref1;
	  var _theme$vars5;
	  return {
	    position: 'absolute',
	    width: 20,
	    height: 20,
	    boxSizing: 'border-box',
	    borderRadius: '50%',
	    outline: 0,
	    backgroundColor: 'currentColor',
	    display: 'flex',
	    alignItems: 'center',
	    justifyContent: 'center',
	    transition: theme.transitions.create(['box-shadow', 'left', 'bottom'], {
	      duration: theme.transitions.duration.shortest
	    }),
	    '&::before': {
	      position: 'absolute',
	      content: '""',
	      borderRadius: 'inherit',
	      width: '100%',
	      height: '100%',
	      boxShadow: (theme.vars || theme).shadows[2]
	    },
	    '&::after': {
	      position: 'absolute',
	      content: '""',
	      borderRadius: '50%',
	      // 42px is the hit target
	      width: 42,
	      height: 42,
	      top: '50%',
	      left: '50%',
	      transform: 'translate(-50%, -50%)'
	    },
	    ["&.".concat(sliderClasses$1.disabled)]: {
	      '&:hover': {
	        boxShadow: 'none'
	      }
	    },
	    variants: [{
	      props: {
	        size: 'small'
	      },
	      style: {
	        width: 12,
	        height: 12,
	        '&::before': {
	          boxShadow: 'none'
	        }
	      }
	    }, {
	      props: {
	        orientation: 'horizontal'
	      },
	      style: {
	        top: '50%',
	        transform: 'translate(-50%, -50%)'
	      }
	    }, {
	      props: {
	        orientation: 'vertical'
	      },
	      style: {
	        left: '50%',
	        transform: 'translate(-50%, 50%)'
	      }
	    }, ...Object.keys(((_theme$vars5 = theme.vars) != null ? _theme$vars5 : theme).palette).filter(key => {
	      var _theme$vars6;
	      return ((_theme$vars6 = theme.vars) != null ? _theme$vars6 : theme).palette[key].main;
	    }).map(color => ({
	      props: {
	        color
	      },
	      style: {
	        ["&:hover, &.".concat(sliderClasses$1.focusVisible)]: _extends$1({}, theme.vars ? {
	          boxShadow: "0px 0px 0px 8px rgba(".concat(theme.vars.palette[color].mainChannel, " / 0.16)")
	        } : {
	          boxShadow: "0px 0px 0px 8px ".concat(colorManipulator.alpha(theme.palette[color].main, 0.16))
	        }, {
	          '@media (hover: none)': {
	            boxShadow: 'none'
	          }
	        }),
	        ["&.".concat(sliderClasses$1.active)]: _extends$1({}, theme.vars ? {
	          boxShadow: "0px 0px 0px 14px rgba(".concat(theme.vars.palette[color].mainChannel, " / 0.16)")
	        } : {
	          boxShadow: "0px 0px 0px 14px ".concat(colorManipulator.alpha(theme.palette[color].main, 0.16))
	        })
	      }
	    }))]
	  };
	});
	const SliderValueLabel = styled$1(SliderValueLabel$1, {
	  name: 'MuiSlider',
	  slot: 'ValueLabel',
	  overridesResolver: (props, styles) => styles.valueLabel
	})(_ref10 => {
	  let {
	    theme
	  } = _ref10;
	  return _extends$1({
	    zIndex: 1,
	    whiteSpace: 'nowrap'
	  }, theme.typography.body2, {
	    fontWeight: 500,
	    transition: theme.transitions.create(['transform'], {
	      duration: theme.transitions.duration.shortest
	    }),
	    position: 'absolute',
	    backgroundColor: (theme.vars || theme).palette.grey[600],
	    borderRadius: 2,
	    color: (theme.vars || theme).palette.common.white,
	    display: 'flex',
	    alignItems: 'center',
	    justifyContent: 'center',
	    padding: '0.25rem 0.75rem',
	    variants: [{
	      props: {
	        orientation: 'horizontal'
	      },
	      style: {
	        transform: 'translateY(-100%) scale(0)',
	        top: '-10px',
	        transformOrigin: 'bottom center',
	        '&::before': {
	          position: 'absolute',
	          content: '""',
	          width: 8,
	          height: 8,
	          transform: 'translate(-50%, 50%) rotate(45deg)',
	          backgroundColor: 'inherit',
	          bottom: 0,
	          left: '50%'
	        },
	        ["&.".concat(sliderClasses$1.valueLabelOpen)]: {
	          transform: 'translateY(-100%) scale(1)'
	        }
	      }
	    }, {
	      props: {
	        orientation: 'vertical'
	      },
	      style: {
	        transform: 'translateY(-50%) scale(0)',
	        right: '30px',
	        top: '50%',
	        transformOrigin: 'right center',
	        '&::before': {
	          position: 'absolute',
	          content: '""',
	          width: 8,
	          height: 8,
	          transform: 'translate(-50%, -50%) rotate(45deg)',
	          backgroundColor: 'inherit',
	          right: -8,
	          top: '50%'
	        },
	        ["&.".concat(sliderClasses$1.valueLabelOpen)]: {
	          transform: 'translateY(-50%) scale(1)'
	        }
	      }
	    }, {
	      props: {
	        size: 'small'
	      },
	      style: {
	        fontSize: theme.typography.pxToRem(12),
	        padding: '0.25rem 0.5rem'
	      }
	    }, {
	      props: {
	        orientation: 'vertical',
	        size: 'small'
	      },
	      style: {
	        right: '20px'
	      }
	    }]
	  });
	});
	const SliderMark = styled$1('span', {
	  name: 'MuiSlider',
	  slot: 'Mark',
	  shouldForwardProp: prop => slotShouldForwardProp(prop) && prop !== 'markActive',
	  overridesResolver: (props, styles) => {
	    const {
	      markActive
	    } = props;
	    return [styles.mark, markActive && styles.markActive];
	  }
	})(_ref11 => {
	  let {
	    theme
	  } = _ref11;
	  return {
	    position: 'absolute',
	    width: 2,
	    height: 2,
	    borderRadius: 1,
	    backgroundColor: 'currentColor',
	    variants: [{
	      props: {
	        orientation: 'horizontal'
	      },
	      style: {
	        top: '50%',
	        transform: 'translate(-1px, -50%)'
	      }
	    }, {
	      props: {
	        orientation: 'vertical'
	      },
	      style: {
	        left: '50%',
	        transform: 'translate(-50%, 1px)'
	      }
	    }, {
	      props: {
	        markActive: true
	      },
	      style: {
	        backgroundColor: (theme.vars || theme).palette.background.paper,
	        opacity: 0.8
	      }
	    }]
	  };
	});
	const SliderMarkLabel = styled$1('span', {
	  name: 'MuiSlider',
	  slot: 'MarkLabel',
	  shouldForwardProp: prop => slotShouldForwardProp(prop) && prop !== 'markLabelActive',
	  overridesResolver: (props, styles) => styles.markLabel
	})(_ref12 => {
	  let {
	    theme
	  } = _ref12;
	  return _extends$1({}, theme.typography.body2, {
	    color: (theme.vars || theme).palette.text.secondary,
	    position: 'absolute',
	    whiteSpace: 'nowrap',
	    variants: [{
	      props: {
	        orientation: 'horizontal'
	      },
	      style: {
	        top: 30,
	        transform: 'translateX(-50%)',
	        '@media (pointer: coarse)': {
	          top: 40
	        }
	      }
	    }, {
	      props: {
	        orientation: 'vertical'
	      },
	      style: {
	        left: 36,
	        transform: 'translateY(50%)',
	        '@media (pointer: coarse)': {
	          left: 44
	        }
	      }
	    }, {
	      props: {
	        markLabelActive: true
	      },
	      style: {
	        color: (theme.vars || theme).palette.text.primary
	      }
	    }]
	  });
	});
	const useUtilityClasses$3 = ownerState => {
	  const {
	    disabled,
	    dragging,
	    marked,
	    orientation,
	    track,
	    classes,
	    color,
	    size
	  } = ownerState;
	  const slots = {
	    root: ['root', disabled && 'disabled', dragging && 'dragging', marked && 'marked', orientation === 'vertical' && 'vertical', track === 'inverted' && 'trackInverted', track === false && 'trackFalse', color && "color".concat(capitalize$1(color)), size && "size".concat(capitalize$1(size))],
	    rail: ['rail'],
	    track: ['track'],
	    mark: ['mark'],
	    markActive: ['markActive'],
	    markLabel: ['markLabel'],
	    markLabelActive: ['markLabelActive'],
	    valueLabel: ['valueLabel'],
	    thumb: ['thumb', disabled && 'disabled', size && "thumbSize".concat(capitalize$1(size)), color && "thumbColor".concat(capitalize$1(color))],
	    active: ['active'],
	    disabled: ['disabled'],
	    focusVisible: ['focusVisible']
	  };
	  return composeClasses(slots, getSliderUtilityClass, classes);
	};
	const Forward = _ref13 => {
	  let {
	    children
	  } = _ref13;
	  return children;
	};
	const Slider = /*#__PURE__*/react.forwardRef(function Slider(inputProps, ref) {
	  var _ref, _slots$root, _ref2, _slots$rail, _ref3, _slots$track, _ref4, _slots$thumb, _ref5, _slots$valueLabel, _ref6, _slots$mark, _ref7, _slots$markLabel, _ref8, _slots$input, _slotProps$root, _slotProps$rail, _slotProps$track, _slotProps$thumb, _slotProps$valueLabel, _slotProps$mark, _slotProps$markLabel, _slotProps$input;
	  const props = useDefaultProps({
	    props: inputProps,
	    name: 'MuiSlider'
	  });
	  const isRtl = useRtl();
	  const {
	      'aria-label': ariaLabel,
	      'aria-valuetext': ariaValuetext,
	      'aria-labelledby': ariaLabelledby,
	      // eslint-disable-next-line react/prop-types
	      component = 'span',
	      components = {},
	      componentsProps = {},
	      color = 'primary',
	      classes: classesProp,
	      className,
	      disableSwap = false,
	      disabled = false,
	      getAriaLabel,
	      getAriaValueText,
	      marks: marksProp = false,
	      max = 100,
	      min = 0,
	      orientation = 'horizontal',
	      shiftStep = 10,
	      size = 'medium',
	      step = 1,
	      scale = Identity,
	      slotProps,
	      slots,
	      track = 'normal',
	      valueLabelDisplay = 'off',
	      valueLabelFormat = Identity
	    } = props,
	    other = _objectWithoutPropertiesLoose$1(props, _excluded$5);
	  const ownerState = _extends$1({}, props, {
	    isRtl,
	    max,
	    min,
	    classes: classesProp,
	    disabled,
	    disableSwap,
	    orientation,
	    marks: marksProp,
	    color,
	    size,
	    step,
	    shiftStep,
	    scale,
	    track,
	    valueLabelDisplay,
	    valueLabelFormat
	  });
	  const {
	    axisProps,
	    getRootProps,
	    getHiddenInputProps,
	    getThumbProps,
	    open,
	    active,
	    axis,
	    focusedThumbIndex,
	    range,
	    dragging,
	    marks,
	    values,
	    trackOffset,
	    trackLeap,
	    getThumbStyle
	  } = useSlider(_extends$1({}, ownerState, {
	    rootRef: ref
	  }));
	  ownerState.marked = marks.length > 0 && marks.some(mark => mark.label);
	  ownerState.dragging = dragging;
	  ownerState.focusedThumbIndex = focusedThumbIndex;
	  const classes = useUtilityClasses$3(ownerState);

	  // support both `slots` and `components` for backward compatibility
	  const RootSlot = (_ref = (_slots$root = slots == null ? void 0 : slots.root) != null ? _slots$root : components.Root) != null ? _ref : SliderRoot;
	  const RailSlot = (_ref2 = (_slots$rail = slots == null ? void 0 : slots.rail) != null ? _slots$rail : components.Rail) != null ? _ref2 : SliderRail;
	  const TrackSlot = (_ref3 = (_slots$track = slots == null ? void 0 : slots.track) != null ? _slots$track : components.Track) != null ? _ref3 : SliderTrack;
	  const ThumbSlot = (_ref4 = (_slots$thumb = slots == null ? void 0 : slots.thumb) != null ? _slots$thumb : components.Thumb) != null ? _ref4 : SliderThumb;
	  const ValueLabelSlot = (_ref5 = (_slots$valueLabel = slots == null ? void 0 : slots.valueLabel) != null ? _slots$valueLabel : components.ValueLabel) != null ? _ref5 : SliderValueLabel;
	  const MarkSlot = (_ref6 = (_slots$mark = slots == null ? void 0 : slots.mark) != null ? _slots$mark : components.Mark) != null ? _ref6 : SliderMark;
	  const MarkLabelSlot = (_ref7 = (_slots$markLabel = slots == null ? void 0 : slots.markLabel) != null ? _slots$markLabel : components.MarkLabel) != null ? _ref7 : SliderMarkLabel;
	  const InputSlot = (_ref8 = (_slots$input = slots == null ? void 0 : slots.input) != null ? _slots$input : components.Input) != null ? _ref8 : 'input';
	  const rootSlotProps = (_slotProps$root = slotProps == null ? void 0 : slotProps.root) != null ? _slotProps$root : componentsProps.root;
	  const railSlotProps = (_slotProps$rail = slotProps == null ? void 0 : slotProps.rail) != null ? _slotProps$rail : componentsProps.rail;
	  const trackSlotProps = (_slotProps$track = slotProps == null ? void 0 : slotProps.track) != null ? _slotProps$track : componentsProps.track;
	  const thumbSlotProps = (_slotProps$thumb = slotProps == null ? void 0 : slotProps.thumb) != null ? _slotProps$thumb : componentsProps.thumb;
	  const valueLabelSlotProps = (_slotProps$valueLabel = slotProps == null ? void 0 : slotProps.valueLabel) != null ? _slotProps$valueLabel : componentsProps.valueLabel;
	  const markSlotProps = (_slotProps$mark = slotProps == null ? void 0 : slotProps.mark) != null ? _slotProps$mark : componentsProps.mark;
	  const markLabelSlotProps = (_slotProps$markLabel = slotProps == null ? void 0 : slotProps.markLabel) != null ? _slotProps$markLabel : componentsProps.markLabel;
	  const inputSlotProps = (_slotProps$input = slotProps == null ? void 0 : slotProps.input) != null ? _slotProps$input : componentsProps.input;
	  const rootProps = useSlotProps({
	    elementType: RootSlot,
	    getSlotProps: getRootProps,
	    externalSlotProps: rootSlotProps,
	    externalForwardedProps: other,
	    additionalProps: _extends$1({}, shouldSpreadAdditionalProps$1(RootSlot) && {
	      as: component
	    }),
	    ownerState: _extends$1({}, ownerState, rootSlotProps == null ? void 0 : rootSlotProps.ownerState),
	    className: [classes.root, className]
	  });
	  const railProps = useSlotProps({
	    elementType: RailSlot,
	    externalSlotProps: railSlotProps,
	    ownerState,
	    className: classes.rail
	  });
	  const trackProps = useSlotProps({
	    elementType: TrackSlot,
	    externalSlotProps: trackSlotProps,
	    additionalProps: {
	      style: _extends$1({}, axisProps[axis].offset(trackOffset), axisProps[axis].leap(trackLeap))
	    },
	    ownerState: _extends$1({}, ownerState, trackSlotProps == null ? void 0 : trackSlotProps.ownerState),
	    className: classes.track
	  });
	  const thumbProps = useSlotProps({
	    elementType: ThumbSlot,
	    getSlotProps: getThumbProps,
	    externalSlotProps: thumbSlotProps,
	    ownerState: _extends$1({}, ownerState, thumbSlotProps == null ? void 0 : thumbSlotProps.ownerState),
	    className: classes.thumb
	  });
	  const valueLabelProps = useSlotProps({
	    elementType: ValueLabelSlot,
	    externalSlotProps: valueLabelSlotProps,
	    ownerState: _extends$1({}, ownerState, valueLabelSlotProps == null ? void 0 : valueLabelSlotProps.ownerState),
	    className: classes.valueLabel
	  });
	  const markProps = useSlotProps({
	    elementType: MarkSlot,
	    externalSlotProps: markSlotProps,
	    ownerState,
	    className: classes.mark
	  });
	  const markLabelProps = useSlotProps({
	    elementType: MarkLabelSlot,
	    externalSlotProps: markLabelSlotProps,
	    ownerState,
	    className: classes.markLabel
	  });
	  const inputSliderProps = useSlotProps({
	    elementType: InputSlot,
	    getSlotProps: getHiddenInputProps,
	    externalSlotProps: inputSlotProps,
	    ownerState
	  });
	  return /*#__PURE__*/jsxRuntime.jsxs(RootSlot, _extends$1({}, rootProps, {
	    children: [/*#__PURE__*/jsxRuntime.jsx(RailSlot, _extends$1({}, railProps)), /*#__PURE__*/jsxRuntime.jsx(TrackSlot, _extends$1({}, trackProps)), marks.filter(mark => mark.value >= min && mark.value <= max).map((mark, index) => {
	      const percent = valueToPercent(mark.value, min, max);
	      const style = axisProps[axis].offset(percent);
	      let markActive;
	      if (track === false) {
	        markActive = values.indexOf(mark.value) !== -1;
	      } else {
	        markActive = track === 'normal' && (range ? mark.value >= values[0] && mark.value <= values[values.length - 1] : mark.value <= values[0]) || track === 'inverted' && (range ? mark.value <= values[0] || mark.value >= values[values.length - 1] : mark.value >= values[0]);
	      }
	      return /*#__PURE__*/jsxRuntime.jsxs(react.Fragment, {
	        children: [/*#__PURE__*/jsxRuntime.jsx(MarkSlot, _extends$1({
	          "data-index": index
	        }, markProps, !isHostComponent(MarkSlot) && {
	          markActive
	        }, {
	          style: _extends$1({}, style, markProps.style),
	          className: clsx(markProps.className, markActive && classes.markActive)
	        })), mark.label != null ? /*#__PURE__*/jsxRuntime.jsx(MarkLabelSlot, _extends$1({
	          "aria-hidden": true,
	          "data-index": index
	        }, markLabelProps, !isHostComponent(MarkLabelSlot) && {
	          markLabelActive: markActive
	        }, {
	          style: _extends$1({}, style, markLabelProps.style),
	          className: clsx(classes.markLabel, markLabelProps.className, markActive && classes.markLabelActive),
	          children: mark.label
	        })) : null]
	      }, index);
	    }), values.map((value, index) => {
	      const percent = valueToPercent(value, min, max);
	      const style = axisProps[axis].offset(percent);
	      const ValueLabelComponent = valueLabelDisplay === 'off' ? Forward : ValueLabelSlot;
	      return /*#__PURE__*/ /* TODO v6: Change component structure. It will help in avoiding the complicated React.cloneElement API added in SliderValueLabel component. Should be: Thumb -> Input, ValueLabel. Follow Joy UI's Slider structure. */jsxRuntime.jsx(ValueLabelComponent, _extends$1({}, !isHostComponent(ValueLabelComponent) && {
	        valueLabelFormat,
	        valueLabelDisplay,
	        value: typeof valueLabelFormat === 'function' ? valueLabelFormat(scale(value), index) : valueLabelFormat,
	        index,
	        open: open === index || active === index || valueLabelDisplay === 'on',
	        disabled
	      }, valueLabelProps, {
	        children: /*#__PURE__*/jsxRuntime.jsx(ThumbSlot, _extends$1({
	          "data-index": index
	        }, thumbProps, {
	          className: clsx(classes.thumb, thumbProps.className, active === index && classes.active, focusedThumbIndex === index && classes.focusVisible),
	          style: _extends$1({}, style, getThumbStyle(index), thumbProps.style),
	          children: /*#__PURE__*/jsxRuntime.jsx(InputSlot, _extends$1({
	            "data-index": index,
	            "aria-label": getAriaLabel ? getAriaLabel(index) : ariaLabel,
	            "aria-valuenow": scale(value),
	            "aria-labelledby": ariaLabelledby,
	            "aria-valuetext": getAriaValueText ? getAriaValueText(scale(value), index) : ariaValuetext,
	            value: values[index]
	          }, inputSliderProps))
	        }))
	      }), index);
	    })]
	  }));
	});
	var Slider$1 = Slider;

	function getTabUtilityClass(slot) {
	  return generateUtilityClass('MuiTab', slot);
	}
	const tabClasses = generateUtilityClasses('MuiTab', ['root', 'labelIcon', 'textColorInherit', 'textColorPrimary', 'textColorSecondary', 'selected', 'disabled', 'fullWidth', 'wrapped', 'iconWrapper']);
	var tabClasses$1 = tabClasses;

	const _excluded$4 = ["className", "disabled", "disableFocusRipple", "fullWidth", "icon", "iconPosition", "indicator", "label", "onChange", "onClick", "onFocus", "selected", "selectionFollowsFocus", "textColor", "value", "wrapped"];
	const useUtilityClasses$2 = ownerState => {
	  const {
	    classes,
	    textColor,
	    fullWidth,
	    wrapped,
	    icon,
	    label,
	    selected,
	    disabled
	  } = ownerState;
	  const slots = {
	    root: ['root', icon && label && 'labelIcon', "textColor".concat(capitalize$1(textColor)), fullWidth && 'fullWidth', wrapped && 'wrapped', selected && 'selected', disabled && 'disabled'],
	    iconWrapper: ['iconWrapper']
	  };
	  return composeClasses(slots, getTabUtilityClass, classes);
	};
	const TabRoot = styled$1(ButtonBase$1, {
	  name: 'MuiTab',
	  slot: 'Root',
	  overridesResolver: (props, styles) => {
	    const {
	      ownerState
	    } = props;
	    return [styles.root, ownerState.label && ownerState.icon && styles.labelIcon, styles["textColor".concat(capitalize$1(ownerState.textColor))], ownerState.fullWidth && styles.fullWidth, ownerState.wrapped && styles.wrapped, {
	      ["& .".concat(tabClasses$1.iconWrapper)]: styles.iconWrapper
	    }];
	  }
	})(_ref => {
	  let {
	    theme,
	    ownerState
	  } = _ref;
	  return _extends$1({}, theme.typography.button, {
	    maxWidth: 360,
	    minWidth: 90,
	    position: 'relative',
	    minHeight: 48,
	    flexShrink: 0,
	    padding: '12px 16px',
	    overflow: 'hidden',
	    whiteSpace: 'normal',
	    textAlign: 'center'
	  }, ownerState.label && {
	    flexDirection: ownerState.iconPosition === 'top' || ownerState.iconPosition === 'bottom' ? 'column' : 'row'
	  }, {
	    lineHeight: 1.25
	  }, ownerState.icon && ownerState.label && {
	    minHeight: 72,
	    paddingTop: 9,
	    paddingBottom: 9,
	    ["& > .".concat(tabClasses$1.iconWrapper)]: _extends$1({}, ownerState.iconPosition === 'top' && {
	      marginBottom: 6
	    }, ownerState.iconPosition === 'bottom' && {
	      marginTop: 6
	    }, ownerState.iconPosition === 'start' && {
	      marginRight: theme.spacing(1)
	    }, ownerState.iconPosition === 'end' && {
	      marginLeft: theme.spacing(1)
	    })
	  }, ownerState.textColor === 'inherit' && {
	    color: 'inherit',
	    opacity: 0.6,
	    // same opacity as theme.palette.text.secondary
	    ["&.".concat(tabClasses$1.selected)]: {
	      opacity: 1
	    },
	    ["&.".concat(tabClasses$1.disabled)]: {
	      opacity: (theme.vars || theme).palette.action.disabledOpacity
	    }
	  }, ownerState.textColor === 'primary' && {
	    color: (theme.vars || theme).palette.text.secondary,
	    ["&.".concat(tabClasses$1.selected)]: {
	      color: (theme.vars || theme).palette.primary.main
	    },
	    ["&.".concat(tabClasses$1.disabled)]: {
	      color: (theme.vars || theme).palette.text.disabled
	    }
	  }, ownerState.textColor === 'secondary' && {
	    color: (theme.vars || theme).palette.text.secondary,
	    ["&.".concat(tabClasses$1.selected)]: {
	      color: (theme.vars || theme).palette.secondary.main
	    },
	    ["&.".concat(tabClasses$1.disabled)]: {
	      color: (theme.vars || theme).palette.text.disabled
	    }
	  }, ownerState.fullWidth && {
	    flexShrink: 1,
	    flexGrow: 1,
	    flexBasis: 0,
	    maxWidth: 'none'
	  }, ownerState.wrapped && {
	    fontSize: theme.typography.pxToRem(12)
	  });
	});
	const Tab = /*#__PURE__*/react.forwardRef(function Tab(inProps, ref) {
	  const props = useDefaultProps({
	    props: inProps,
	    name: 'MuiTab'
	  });
	  const {
	      className,
	      disabled = false,
	      disableFocusRipple = false,
	      // eslint-disable-next-line react/prop-types
	      fullWidth,
	      icon: iconProp,
	      iconPosition = 'top',
	      // eslint-disable-next-line react/prop-types
	      indicator,
	      label,
	      onChange,
	      onClick,
	      onFocus,
	      // eslint-disable-next-line react/prop-types
	      selected,
	      // eslint-disable-next-line react/prop-types
	      selectionFollowsFocus,
	      // eslint-disable-next-line react/prop-types
	      textColor = 'inherit',
	      value,
	      wrapped = false
	    } = props,
	    other = _objectWithoutPropertiesLoose$1(props, _excluded$4);
	  const ownerState = _extends$1({}, props, {
	    disabled,
	    disableFocusRipple,
	    selected,
	    icon: !!iconProp,
	    iconPosition,
	    label: !!label,
	    fullWidth,
	    textColor,
	    wrapped
	  });
	  const classes = useUtilityClasses$2(ownerState);
	  const icon = iconProp && label && /*#__PURE__*/react.isValidElement(iconProp) ? /*#__PURE__*/react.cloneElement(iconProp, {
	    className: clsx(classes.iconWrapper, iconProp.props.className)
	  }) : iconProp;
	  const handleClick = event => {
	    if (!selected && onChange) {
	      onChange(event, value);
	    }
	    if (onClick) {
	      onClick(event);
	    }
	  };
	  const handleFocus = event => {
	    if (selectionFollowsFocus && !selected && onChange) {
	      onChange(event, value);
	    }
	    if (onFocus) {
	      onFocus(event);
	    }
	  };
	  return /*#__PURE__*/jsxRuntime.jsxs(TabRoot, _extends$1({
	    focusRipple: !disableFocusRipple,
	    className: clsx(classes.root, className),
	    ref: ref,
	    role: "tab",
	    "aria-selected": selected,
	    disabled: disabled,
	    onClick: handleClick,
	    onFocus: handleFocus,
	    ownerState: ownerState,
	    tabIndex: selected ? 0 : -1
	  }, other, {
	    children: [iconPosition === 'top' || iconPosition === 'start' ? /*#__PURE__*/jsxRuntime.jsxs(react.Fragment, {
	      children: [icon, label]
	    }) : /*#__PURE__*/jsxRuntime.jsxs(react.Fragment, {
	      children: [label, icon]
	    }), indicator]
	  }));
	});
	var Tab$1 = Tab;

	var KeyboardArrowLeft = createSvgIcon$1(/*#__PURE__*/jsxRuntime.jsx("path", {
	  d: "M15.41 16.09l-4.58-4.59 4.58-4.59L14 5.5l-6 6 6 6z"
	}), 'KeyboardArrowLeft');

	var KeyboardArrowRight = createSvgIcon$1(/*#__PURE__*/jsxRuntime.jsx("path", {
	  d: "M8.59 16.34l4.58-4.59-4.58-4.59L10 5.75l6 6-6 6z"
	}), 'KeyboardArrowRight');

	function easeInOutSin(time) {
	  return (1 + Math.sin(Math.PI * time - Math.PI / 2)) / 2;
	}
	function animate(property, element, to) {
	  let options = arguments.length > 3 && arguments[3] !== undefined ? arguments[3] : {};
	  let cb = arguments.length > 4 && arguments[4] !== undefined ? arguments[4] : () => {};
	  const {
	    ease = easeInOutSin,
	    duration = 300 // standard
	  } = options;
	  let start = null;
	  const from = element[property];
	  let cancelled = false;
	  const cancel = () => {
	    cancelled = true;
	  };
	  const step = timestamp => {
	    if (cancelled) {
	      cb(new Error('Animation cancelled'));
	      return;
	    }
	    if (start === null) {
	      start = timestamp;
	    }
	    const time = Math.min(1, (timestamp - start) / duration);
	    element[property] = ease(time) * (to - from) + from;
	    if (time >= 1) {
	      requestAnimationFrame(() => {
	        cb(null);
	      });
	      return;
	    }
	    requestAnimationFrame(step);
	  };
	  if (from === to) {
	    cb(new Error('Element already at target position'));
	    return cancel;
	  }
	  requestAnimationFrame(step);
	  return cancel;
	}

	const _excluded$3 = ["onChange"];
	const styles = {
	  width: 99,
	  height: 99,
	  position: 'absolute',
	  top: -9999,
	  overflow: 'scroll'
	};

	/**
	 * @ignore - internal component.
	 * The component originates from https://github.com/STORIS/react-scrollbar-size.
	 * It has been moved into the core in order to minimize the bundle size.
	 */
	function ScrollbarSize(props) {
	  const {
	      onChange
	    } = props,
	    other = _objectWithoutPropertiesLoose$1(props, _excluded$3);
	  const scrollbarHeight = react.useRef();
	  const nodeRef = react.useRef(null);
	  const setMeasurements = () => {
	    scrollbarHeight.current = nodeRef.current.offsetHeight - nodeRef.current.clientHeight;
	  };
	  useEnhancedEffect$1(() => {
	    const handleResize = debounce(() => {
	      const prevHeight = scrollbarHeight.current;
	      setMeasurements();
	      if (prevHeight !== scrollbarHeight.current) {
	        onChange(scrollbarHeight.current);
	      }
	    });
	    const containerWindow = ownerWindow(nodeRef.current);
	    containerWindow.addEventListener('resize', handleResize);
	    return () => {
	      handleResize.clear();
	      containerWindow.removeEventListener('resize', handleResize);
	    };
	  }, [onChange]);
	  react.useEffect(() => {
	    setMeasurements();
	    onChange(scrollbarHeight.current);
	  }, [onChange]);
	  return /*#__PURE__*/jsxRuntime.jsx("div", _extends$1({
	    style: styles
	  }, other, {
	    ref: nodeRef
	  }));
	}

	function getTabScrollButtonUtilityClass(slot) {
	  return generateUtilityClass('MuiTabScrollButton', slot);
	}
	const tabScrollButtonClasses = generateUtilityClasses('MuiTabScrollButton', ['root', 'vertical', 'horizontal', 'disabled']);
	var tabScrollButtonClasses$1 = tabScrollButtonClasses;

	const _excluded$2 = ["className", "slots", "slotProps", "direction", "orientation", "disabled"];
	const useUtilityClasses$1 = ownerState => {
	  const {
	    classes,
	    orientation,
	    disabled
	  } = ownerState;
	  const slots = {
	    root: ['root', orientation, disabled && 'disabled']
	  };
	  return composeClasses(slots, getTabScrollButtonUtilityClass, classes);
	};
	const TabScrollButtonRoot = styled$1(ButtonBase$1, {
	  name: 'MuiTabScrollButton',
	  slot: 'Root',
	  overridesResolver: (props, styles) => {
	    const {
	      ownerState
	    } = props;
	    return [styles.root, ownerState.orientation && styles[ownerState.orientation]];
	  }
	})(_ref => {
	  let {
	    ownerState
	  } = _ref;
	  return _extends$1({
	    width: 40,
	    flexShrink: 0,
	    opacity: 0.8,
	    ["&.".concat(tabScrollButtonClasses$1.disabled)]: {
	      opacity: 0
	    }
	  }, ownerState.orientation === 'vertical' && {
	    width: '100%',
	    height: 40,
	    '& svg': {
	      transform: "rotate(".concat(ownerState.isRtl ? -90 : 90, "deg)")
	    }
	  });
	});
	const TabScrollButton = /*#__PURE__*/react.forwardRef(function TabScrollButton(inProps, ref) {
	  var _slots$StartScrollBut, _slots$EndScrollButto;
	  const props = useDefaultProps({
	    props: inProps,
	    name: 'MuiTabScrollButton'
	  });
	  const {
	      className,
	      slots = {},
	      slotProps = {},
	      direction
	    } = props,
	    other = _objectWithoutPropertiesLoose$1(props, _excluded$2);
	  const isRtl = useRtl();
	  const ownerState = _extends$1({
	    isRtl
	  }, props);
	  const classes = useUtilityClasses$1(ownerState);
	  const StartButtonIcon = (_slots$StartScrollBut = slots.StartScrollButtonIcon) != null ? _slots$StartScrollBut : KeyboardArrowLeft;
	  const EndButtonIcon = (_slots$EndScrollButto = slots.EndScrollButtonIcon) != null ? _slots$EndScrollButto : KeyboardArrowRight;
	  const startButtonIconProps = useSlotProps({
	    elementType: StartButtonIcon,
	    externalSlotProps: slotProps.startScrollButtonIcon,
	    additionalProps: {
	      fontSize: 'small'
	    },
	    ownerState
	  });
	  const endButtonIconProps = useSlotProps({
	    elementType: EndButtonIcon,
	    externalSlotProps: slotProps.endScrollButtonIcon,
	    additionalProps: {
	      fontSize: 'small'
	    },
	    ownerState
	  });
	  return /*#__PURE__*/jsxRuntime.jsx(TabScrollButtonRoot, _extends$1({
	    component: "div",
	    className: clsx(classes.root, className),
	    ref: ref,
	    role: null,
	    ownerState: ownerState,
	    tabIndex: null
	  }, other, {
	    children: direction === 'left' ? /*#__PURE__*/jsxRuntime.jsx(StartButtonIcon, _extends$1({}, startButtonIconProps)) : /*#__PURE__*/jsxRuntime.jsx(EndButtonIcon, _extends$1({}, endButtonIconProps))
	  }));
	});
	var TabScrollButton$1 = TabScrollButton;

	function getTabsUtilityClass(slot) {
	  return generateUtilityClass('MuiTabs', slot);
	}
	const tabsClasses = generateUtilityClasses('MuiTabs', ['root', 'vertical', 'flexContainer', 'flexContainerVertical', 'centered', 'scroller', 'fixed', 'scrollableX', 'scrollableY', 'hideScrollbar', 'scrollButtons', 'scrollButtonsHideMobile', 'indicator']);
	var tabsClasses$1 = tabsClasses;

	const _excluded$1 = ["aria-label", "aria-labelledby", "action", "centered", "children", "className", "component", "allowScrollButtonsMobile", "indicatorColor", "onChange", "orientation", "ScrollButtonComponent", "scrollButtons", "selectionFollowsFocus", "slots", "slotProps", "TabIndicatorProps", "TabScrollButtonProps", "textColor", "value", "variant", "visibleScrollbar"];
	const nextItem = (list, item) => {
	  if (list === item) {
	    return list.firstChild;
	  }
	  if (item && item.nextElementSibling) {
	    return item.nextElementSibling;
	  }
	  return list.firstChild;
	};
	const previousItem = (list, item) => {
	  if (list === item) {
	    return list.lastChild;
	  }
	  if (item && item.previousElementSibling) {
	    return item.previousElementSibling;
	  }
	  return list.lastChild;
	};
	const moveFocus = (list, currentFocus, traversalFunction) => {
	  let wrappedOnce = false;
	  let nextFocus = traversalFunction(list, currentFocus);
	  while (nextFocus) {
	    // Prevent infinite loop.
	    if (nextFocus === list.firstChild) {
	      if (wrappedOnce) {
	        return;
	      }
	      wrappedOnce = true;
	    }

	    // Same logic as useAutocomplete.js
	    const nextFocusDisabled = nextFocus.disabled || nextFocus.getAttribute('aria-disabled') === 'true';
	    if (!nextFocus.hasAttribute('tabindex') || nextFocusDisabled) {
	      // Move to the next element.
	      nextFocus = traversalFunction(list, nextFocus);
	    } else {
	      nextFocus.focus();
	      return;
	    }
	  }
	};
	const useUtilityClasses = ownerState => {
	  const {
	    vertical,
	    fixed,
	    hideScrollbar,
	    scrollableX,
	    scrollableY,
	    centered,
	    scrollButtonsHideMobile,
	    classes
	  } = ownerState;
	  const slots = {
	    root: ['root', vertical && 'vertical'],
	    scroller: ['scroller', fixed && 'fixed', hideScrollbar && 'hideScrollbar', scrollableX && 'scrollableX', scrollableY && 'scrollableY'],
	    flexContainer: ['flexContainer', vertical && 'flexContainerVertical', centered && 'centered'],
	    indicator: ['indicator'],
	    scrollButtons: ['scrollButtons', scrollButtonsHideMobile && 'scrollButtonsHideMobile'],
	    scrollableX: [scrollableX && 'scrollableX'],
	    hideScrollbar: [hideScrollbar && 'hideScrollbar']
	  };
	  return composeClasses(slots, getTabsUtilityClass, classes);
	};
	const TabsRoot = styled$1('div', {
	  name: 'MuiTabs',
	  slot: 'Root',
	  overridesResolver: (props, styles) => {
	    const {
	      ownerState
	    } = props;
	    return [{
	      ["& .".concat(tabsClasses$1.scrollButtons)]: styles.scrollButtons
	    }, {
	      ["& .".concat(tabsClasses$1.scrollButtons)]: ownerState.scrollButtonsHideMobile && styles.scrollButtonsHideMobile
	    }, styles.root, ownerState.vertical && styles.vertical];
	  }
	})(_ref => {
	  let {
	    ownerState,
	    theme
	  } = _ref;
	  return _extends$1({
	    overflow: 'hidden',
	    minHeight: 48,
	    // Add iOS momentum scrolling for iOS < 13.0
	    WebkitOverflowScrolling: 'touch',
	    display: 'flex'
	  }, ownerState.vertical && {
	    flexDirection: 'column'
	  }, ownerState.scrollButtonsHideMobile && {
	    ["& .".concat(tabsClasses$1.scrollButtons)]: {
	      [theme.breakpoints.down('sm')]: {
	        display: 'none'
	      }
	    }
	  });
	});
	const TabsScroller = styled$1('div', {
	  name: 'MuiTabs',
	  slot: 'Scroller',
	  overridesResolver: (props, styles) => {
	    const {
	      ownerState
	    } = props;
	    return [styles.scroller, ownerState.fixed && styles.fixed, ownerState.hideScrollbar && styles.hideScrollbar, ownerState.scrollableX && styles.scrollableX, ownerState.scrollableY && styles.scrollableY];
	  }
	})(_ref2 => {
	  let {
	    ownerState
	  } = _ref2;
	  return _extends$1({
	    position: 'relative',
	    display: 'inline-block',
	    flex: '1 1 auto',
	    whiteSpace: 'nowrap'
	  }, ownerState.fixed && {
	    overflowX: 'hidden',
	    width: '100%'
	  }, ownerState.hideScrollbar && {
	    // Hide dimensionless scrollbar on macOS
	    scrollbarWidth: 'none',
	    // Firefox
	    '&::-webkit-scrollbar': {
	      display: 'none' // Safari + Chrome
	    }
	  }, ownerState.scrollableX && {
	    overflowX: 'auto',
	    overflowY: 'hidden'
	  }, ownerState.scrollableY && {
	    overflowY: 'auto',
	    overflowX: 'hidden'
	  });
	});
	const FlexContainer = styled$1('div', {
	  name: 'MuiTabs',
	  slot: 'FlexContainer',
	  overridesResolver: (props, styles) => {
	    const {
	      ownerState
	    } = props;
	    return [styles.flexContainer, ownerState.vertical && styles.flexContainerVertical, ownerState.centered && styles.centered];
	  }
	})(_ref3 => {
	  let {
	    ownerState
	  } = _ref3;
	  return _extends$1({
	    display: 'flex'
	  }, ownerState.vertical && {
	    flexDirection: 'column'
	  }, ownerState.centered && {
	    justifyContent: 'center'
	  });
	});
	const TabsIndicator = styled$1('span', {
	  name: 'MuiTabs',
	  slot: 'Indicator',
	  overridesResolver: (props, styles) => styles.indicator
	})(_ref4 => {
	  let {
	    ownerState,
	    theme
	  } = _ref4;
	  return _extends$1({
	    position: 'absolute',
	    height: 2,
	    bottom: 0,
	    width: '100%',
	    transition: theme.transitions.create()
	  }, ownerState.indicatorColor === 'primary' && {
	    backgroundColor: (theme.vars || theme).palette.primary.main
	  }, ownerState.indicatorColor === 'secondary' && {
	    backgroundColor: (theme.vars || theme).palette.secondary.main
	  }, ownerState.vertical && {
	    height: '100%',
	    width: 2,
	    right: 0
	  });
	});
	const TabsScrollbarSize = styled$1(ScrollbarSize)({
	  overflowX: 'auto',
	  overflowY: 'hidden',
	  // Hide dimensionless scrollbar on macOS
	  scrollbarWidth: 'none',
	  // Firefox
	  '&::-webkit-scrollbar': {
	    display: 'none' // Safari + Chrome
	  }
	});
	const defaultIndicatorStyle = {};
	const Tabs = /*#__PURE__*/react.forwardRef(function Tabs(inProps, ref) {
	  const props = useDefaultProps({
	    props: inProps,
	    name: 'MuiTabs'
	  });
	  const theme = useTheme();
	  const isRtl = useRtl();
	  const {
	      'aria-label': ariaLabel,
	      'aria-labelledby': ariaLabelledBy,
	      action,
	      centered = false,
	      children: childrenProp,
	      className,
	      component = 'div',
	      allowScrollButtonsMobile = false,
	      indicatorColor = 'primary',
	      onChange,
	      orientation = 'horizontal',
	      ScrollButtonComponent = TabScrollButton$1,
	      scrollButtons = 'auto',
	      selectionFollowsFocus,
	      slots = {},
	      slotProps = {},
	      TabIndicatorProps = {},
	      TabScrollButtonProps = {},
	      textColor = 'primary',
	      value,
	      variant = 'standard',
	      visibleScrollbar = false
	    } = props,
	    other = _objectWithoutPropertiesLoose$1(props, _excluded$1);
	  const scrollable = variant === 'scrollable';
	  const vertical = orientation === 'vertical';
	  const scrollStart = vertical ? 'scrollTop' : 'scrollLeft';
	  const start = vertical ? 'top' : 'left';
	  const end = vertical ? 'bottom' : 'right';
	  const clientSize = vertical ? 'clientHeight' : 'clientWidth';
	  const size = vertical ? 'height' : 'width';
	  const ownerState = _extends$1({}, props, {
	    component,
	    allowScrollButtonsMobile,
	    indicatorColor,
	    orientation,
	    vertical,
	    scrollButtons,
	    textColor,
	    variant,
	    visibleScrollbar,
	    fixed: !scrollable,
	    hideScrollbar: scrollable && !visibleScrollbar,
	    scrollableX: scrollable && !vertical,
	    scrollableY: scrollable && vertical,
	    centered: centered && !scrollable,
	    scrollButtonsHideMobile: !allowScrollButtonsMobile
	  });
	  const classes = useUtilityClasses(ownerState);
	  const startScrollButtonIconProps = useSlotProps({
	    elementType: slots.StartScrollButtonIcon,
	    externalSlotProps: slotProps.startScrollButtonIcon,
	    ownerState
	  });
	  const endScrollButtonIconProps = useSlotProps({
	    elementType: slots.EndScrollButtonIcon,
	    externalSlotProps: slotProps.endScrollButtonIcon,
	    ownerState
	  });
	  const [mounted, setMounted] = react.useState(false);
	  const [indicatorStyle, setIndicatorStyle] = react.useState(defaultIndicatorStyle);
	  const [displayStartScroll, setDisplayStartScroll] = react.useState(false);
	  const [displayEndScroll, setDisplayEndScroll] = react.useState(false);
	  const [updateScrollObserver, setUpdateScrollObserver] = react.useState(false);
	  const [scrollerStyle, setScrollerStyle] = react.useState({
	    overflow: 'hidden',
	    scrollbarWidth: 0
	  });
	  const valueToIndex = new Map();
	  const tabsRef = react.useRef(null);
	  const tabListRef = react.useRef(null);
	  const getTabsMeta = () => {
	    const tabsNode = tabsRef.current;
	    let tabsMeta;
	    if (tabsNode) {
	      const rect = tabsNode.getBoundingClientRect();
	      // create a new object with ClientRect class props + scrollLeft
	      tabsMeta = {
	        clientWidth: tabsNode.clientWidth,
	        scrollLeft: tabsNode.scrollLeft,
	        scrollTop: tabsNode.scrollTop,
	        scrollLeftNormalized: getNormalizedScrollLeft(tabsNode, isRtl ? 'rtl' : 'ltr'),
	        scrollWidth: tabsNode.scrollWidth,
	        top: rect.top,
	        bottom: rect.bottom,
	        left: rect.left,
	        right: rect.right
	      };
	    }
	    let tabMeta;
	    if (tabsNode && value !== false) {
	      const children = tabListRef.current.children;
	      if (children.length > 0) {
	        const tab = children[valueToIndex.get(value)];
	        tabMeta = tab ? tab.getBoundingClientRect() : null;
	      }
	    }
	    return {
	      tabsMeta,
	      tabMeta
	    };
	  };
	  const updateIndicatorState = useEventCallback(() => {
	    const {
	      tabsMeta,
	      tabMeta
	    } = getTabsMeta();
	    let startValue = 0;
	    let startIndicator;
	    if (vertical) {
	      startIndicator = 'top';
	      if (tabMeta && tabsMeta) {
	        startValue = tabMeta.top - tabsMeta.top + tabsMeta.scrollTop;
	      }
	    } else {
	      startIndicator = isRtl ? 'right' : 'left';
	      if (tabMeta && tabsMeta) {
	        const correction = isRtl ? tabsMeta.scrollLeftNormalized + tabsMeta.clientWidth - tabsMeta.scrollWidth : tabsMeta.scrollLeft;
	        startValue = (isRtl ? -1 : 1) * (tabMeta[startIndicator] - tabsMeta[startIndicator] + correction);
	      }
	    }
	    const newIndicatorStyle = {
	      [startIndicator]: startValue,
	      // May be wrong until the font is loaded.
	      [size]: tabMeta ? tabMeta[size] : 0
	    };

	    // IE11 support, replace with Number.isNaN
	    // eslint-disable-next-line no-restricted-globals
	    if (isNaN(indicatorStyle[startIndicator]) || isNaN(indicatorStyle[size])) {
	      setIndicatorStyle(newIndicatorStyle);
	    } else {
	      const dStart = Math.abs(indicatorStyle[startIndicator] - newIndicatorStyle[startIndicator]);
	      const dSize = Math.abs(indicatorStyle[size] - newIndicatorStyle[size]);
	      if (dStart >= 1 || dSize >= 1) {
	        setIndicatorStyle(newIndicatorStyle);
	      }
	    }
	  });
	  const scroll = function (scrollValue) {
	    let {
	      animation = true
	    } = arguments.length > 1 && arguments[1] !== undefined ? arguments[1] : {};
	    if (animation) {
	      animate(scrollStart, tabsRef.current, scrollValue, {
	        duration: theme.transitions.duration.standard
	      });
	    } else {
	      tabsRef.current[scrollStart] = scrollValue;
	    }
	  };
	  const moveTabsScroll = delta => {
	    let scrollValue = tabsRef.current[scrollStart];
	    if (vertical) {
	      scrollValue += delta;
	    } else {
	      scrollValue += delta * (isRtl ? -1 : 1);
	      // Fix for Edge
	      scrollValue *= isRtl && detectScrollType() === 'reverse' ? -1 : 1;
	    }
	    scroll(scrollValue);
	  };
	  const getScrollSize = () => {
	    const containerSize = tabsRef.current[clientSize];
	    let totalSize = 0;
	    const children = Array.from(tabListRef.current.children);
	    for (let i = 0; i < children.length; i += 1) {
	      const tab = children[i];
	      if (totalSize + tab[clientSize] > containerSize) {
	        // If the first item is longer than the container size, then only scroll
	        // by the container size.
	        if (i === 0) {
	          totalSize = containerSize;
	        }
	        break;
	      }
	      totalSize += tab[clientSize];
	    }
	    return totalSize;
	  };
	  const handleStartScrollClick = () => {
	    moveTabsScroll(-1 * getScrollSize());
	  };
	  const handleEndScrollClick = () => {
	    moveTabsScroll(getScrollSize());
	  };

	  // TODO Remove <ScrollbarSize /> as browser support for hiding the scrollbar
	  // with CSS improves.
	  const handleScrollbarSizeChange = react.useCallback(scrollbarWidth => {
	    setScrollerStyle({
	      overflow: null,
	      scrollbarWidth
	    });
	  }, []);
	  const getConditionalElements = () => {
	    const conditionalElements = {};
	    conditionalElements.scrollbarSizeListener = scrollable ? /*#__PURE__*/jsxRuntime.jsx(TabsScrollbarSize, {
	      onChange: handleScrollbarSizeChange,
	      className: clsx(classes.scrollableX, classes.hideScrollbar)
	    }) : null;
	    const scrollButtonsActive = displayStartScroll || displayEndScroll;
	    const showScrollButtons = scrollable && (scrollButtons === 'auto' && scrollButtonsActive || scrollButtons === true);
	    conditionalElements.scrollButtonStart = showScrollButtons ? /*#__PURE__*/jsxRuntime.jsx(ScrollButtonComponent, _extends$1({
	      slots: {
	        StartScrollButtonIcon: slots.StartScrollButtonIcon
	      },
	      slotProps: {
	        startScrollButtonIcon: startScrollButtonIconProps
	      },
	      orientation: orientation,
	      direction: isRtl ? 'right' : 'left',
	      onClick: handleStartScrollClick,
	      disabled: !displayStartScroll
	    }, TabScrollButtonProps, {
	      className: clsx(classes.scrollButtons, TabScrollButtonProps.className)
	    })) : null;
	    conditionalElements.scrollButtonEnd = showScrollButtons ? /*#__PURE__*/jsxRuntime.jsx(ScrollButtonComponent, _extends$1({
	      slots: {
	        EndScrollButtonIcon: slots.EndScrollButtonIcon
	      },
	      slotProps: {
	        endScrollButtonIcon: endScrollButtonIconProps
	      },
	      orientation: orientation,
	      direction: isRtl ? 'left' : 'right',
	      onClick: handleEndScrollClick,
	      disabled: !displayEndScroll
	    }, TabScrollButtonProps, {
	      className: clsx(classes.scrollButtons, TabScrollButtonProps.className)
	    })) : null;
	    return conditionalElements;
	  };
	  const scrollSelectedIntoView = useEventCallback(animation => {
	    const {
	      tabsMeta,
	      tabMeta
	    } = getTabsMeta();
	    if (!tabMeta || !tabsMeta) {
	      return;
	    }
	    if (tabMeta[start] < tabsMeta[start]) {
	      // left side of button is out of view
	      const nextScrollStart = tabsMeta[scrollStart] + (tabMeta[start] - tabsMeta[start]);
	      scroll(nextScrollStart, {
	        animation
	      });
	    } else if (tabMeta[end] > tabsMeta[end]) {
	      // right side of button is out of view
	      const nextScrollStart = tabsMeta[scrollStart] + (tabMeta[end] - tabsMeta[end]);
	      scroll(nextScrollStart, {
	        animation
	      });
	    }
	  });
	  const updateScrollButtonState = useEventCallback(() => {
	    if (scrollable && scrollButtons !== false) {
	      setUpdateScrollObserver(!updateScrollObserver);
	    }
	  });
	  react.useEffect(() => {
	    const handleResize = debounce(() => {
	      // If the Tabs component is replaced by Suspense with a fallback, the last
	      // ResizeObserver's handler that runs because of the change in the layout is trying to
	      // access a dom node that is no longer there (as the fallback component is being shown instead).
	      // See https://github.com/mui/material-ui/issues/33276
	      // TODO: Add tests that will ensure the component is not failing when
	      // replaced by Suspense with a fallback, once React is updated to version 18
	      if (tabsRef.current) {
	        updateIndicatorState();
	      }
	    });
	    let resizeObserver;

	    /**
	     * @type {MutationCallback}
	     */
	    const handleMutation = records => {
	      records.forEach(record => {
	        record.removedNodes.forEach(item => {
	          var _resizeObserver;
	          (_resizeObserver = resizeObserver) == null || _resizeObserver.unobserve(item);
	        });
	        record.addedNodes.forEach(item => {
	          var _resizeObserver2;
	          (_resizeObserver2 = resizeObserver) == null || _resizeObserver2.observe(item);
	        });
	      });
	      handleResize();
	      updateScrollButtonState();
	    };
	    const win = ownerWindow(tabsRef.current);
	    win.addEventListener('resize', handleResize);
	    let mutationObserver;
	    if (typeof ResizeObserver !== 'undefined') {
	      resizeObserver = new ResizeObserver(handleResize);
	      Array.from(tabListRef.current.children).forEach(child => {
	        resizeObserver.observe(child);
	      });
	    }
	    if (typeof MutationObserver !== 'undefined') {
	      mutationObserver = new MutationObserver(handleMutation);
	      mutationObserver.observe(tabListRef.current, {
	        childList: true
	      });
	    }
	    return () => {
	      var _mutationObserver, _resizeObserver3;
	      handleResize.clear();
	      win.removeEventListener('resize', handleResize);
	      (_mutationObserver = mutationObserver) == null || _mutationObserver.disconnect();
	      (_resizeObserver3 = resizeObserver) == null || _resizeObserver3.disconnect();
	    };
	  }, [updateIndicatorState, updateScrollButtonState]);

	  /**
	   * Toggle visibility of start and end scroll buttons
	   * Using IntersectionObserver on first and last Tabs.
	   */
	  react.useEffect(() => {
	    const tabListChildren = Array.from(tabListRef.current.children);
	    const length = tabListChildren.length;
	    if (typeof IntersectionObserver !== 'undefined' && length > 0 && scrollable && scrollButtons !== false) {
	      const firstTab = tabListChildren[0];
	      const lastTab = tabListChildren[length - 1];
	      const observerOptions = {
	        root: tabsRef.current,
	        threshold: 0.99
	      };
	      const handleScrollButtonStart = entries => {
	        setDisplayStartScroll(!entries[0].isIntersecting);
	      };
	      const firstObserver = new IntersectionObserver(handleScrollButtonStart, observerOptions);
	      firstObserver.observe(firstTab);
	      const handleScrollButtonEnd = entries => {
	        setDisplayEndScroll(!entries[0].isIntersecting);
	      };
	      const lastObserver = new IntersectionObserver(handleScrollButtonEnd, observerOptions);
	      lastObserver.observe(lastTab);
	      return () => {
	        firstObserver.disconnect();
	        lastObserver.disconnect();
	      };
	    }
	    return undefined;
	  }, [scrollable, scrollButtons, updateScrollObserver, childrenProp == null ? void 0 : childrenProp.length]);
	  react.useEffect(() => {
	    setMounted(true);
	  }, []);
	  react.useEffect(() => {
	    updateIndicatorState();
	  });
	  react.useEffect(() => {
	    // Don't animate on the first render.
	    scrollSelectedIntoView(defaultIndicatorStyle !== indicatorStyle);
	  }, [scrollSelectedIntoView, indicatorStyle]);
	  react.useImperativeHandle(action, () => ({
	    updateIndicator: updateIndicatorState,
	    updateScrollButtons: updateScrollButtonState
	  }), [updateIndicatorState, updateScrollButtonState]);
	  const indicator = /*#__PURE__*/jsxRuntime.jsx(TabsIndicator, _extends$1({}, TabIndicatorProps, {
	    className: clsx(classes.indicator, TabIndicatorProps.className),
	    ownerState: ownerState,
	    style: _extends$1({}, indicatorStyle, TabIndicatorProps.style)
	  }));
	  let childIndex = 0;
	  const children = react.Children.map(childrenProp, child => {
	    if (! /*#__PURE__*/react.isValidElement(child)) {
	      return null;
	    }
	    const childValue = child.props.value === undefined ? childIndex : child.props.value;
	    valueToIndex.set(childValue, childIndex);
	    const selected = childValue === value;
	    childIndex += 1;
	    return /*#__PURE__*/react.cloneElement(child, _extends$1({
	      fullWidth: variant === 'fullWidth',
	      indicator: selected && !mounted && indicator,
	      selected,
	      selectionFollowsFocus,
	      onChange,
	      textColor,
	      value: childValue
	    }, childIndex === 1 && value === false && !child.props.tabIndex ? {
	      tabIndex: 0
	    } : {}));
	  });
	  const handleKeyDown = event => {
	    const list = tabListRef.current;
	    const currentFocus = ownerDocument(list).activeElement;
	    // Keyboard navigation assumes that [role="tab"] are siblings
	    // though we might warn in the future about nested, interactive elements
	    // as a a11y violation
	    const role = currentFocus.getAttribute('role');
	    if (role !== 'tab') {
	      return;
	    }
	    let previousItemKey = orientation === 'horizontal' ? 'ArrowLeft' : 'ArrowUp';
	    let nextItemKey = orientation === 'horizontal' ? 'ArrowRight' : 'ArrowDown';
	    if (orientation === 'horizontal' && isRtl) {
	      // swap previousItemKey with nextItemKey
	      previousItemKey = 'ArrowRight';
	      nextItemKey = 'ArrowLeft';
	    }
	    switch (event.key) {
	      case previousItemKey:
	        event.preventDefault();
	        moveFocus(list, currentFocus, previousItem);
	        break;
	      case nextItemKey:
	        event.preventDefault();
	        moveFocus(list, currentFocus, nextItem);
	        break;
	      case 'Home':
	        event.preventDefault();
	        moveFocus(list, null, nextItem);
	        break;
	      case 'End':
	        event.preventDefault();
	        moveFocus(list, null, previousItem);
	        break;
	    }
	  };
	  const conditionalElements = getConditionalElements();
	  return /*#__PURE__*/jsxRuntime.jsxs(TabsRoot, _extends$1({
	    className: clsx(classes.root, className),
	    ownerState: ownerState,
	    ref: ref,
	    as: component
	  }, other, {
	    children: [conditionalElements.scrollButtonStart, conditionalElements.scrollbarSizeListener, /*#__PURE__*/jsxRuntime.jsxs(TabsScroller, {
	      className: classes.scroller,
	      ownerState: ownerState,
	      style: {
	        overflow: scrollerStyle.overflow,
	        [vertical ? "margin".concat(isRtl ? 'Left' : 'Right') : 'marginBottom']: visibleScrollbar ? undefined : -scrollerStyle.scrollbarWidth
	      },
	      ref: tabsRef,
	      children: [/*#__PURE__*/jsxRuntime.jsx(FlexContainer, {
	        "aria-label": ariaLabel,
	        "aria-labelledby": ariaLabelledBy,
	        "aria-orientation": orientation === 'vertical' ? 'vertical' : null,
	        className: classes.flexContainer,
	        ownerState: ownerState,
	        onKeyDown: handleKeyDown,
	        ref: tabListRef,
	        role: "tablist",
	        children: children
	      }), mounted && indicator]
	    }), conditionalElements.scrollButtonEnd]
	  }));
	});
	var Tabs$1 = Tabs;

	/**
	 * React Router DOM v6.30.3
	 *
	 * Copyright (c) Remix Software Inc.
	 *
	 * This source code is licensed under the MIT license found in the
	 * LICENSE.md file in the root directory of this source tree.
	 *
	 * @license MIT
	 */
	function _extends() {
	  _extends = Object.assign ? Object.assign.bind() : function (target) {
	    for (var i = 1; i < arguments.length; i++) {
	      var source = arguments[i];
	      for (var key in source) {
	        if (Object.prototype.hasOwnProperty.call(source, key)) {
	          target[key] = source[key];
	        }
	      }
	    }
	    return target;
	  };
	  return _extends.apply(this, arguments);
	}
	function _objectWithoutPropertiesLoose(source, excluded) {
	  if (source == null) return {};
	  var target = {};
	  var sourceKeys = Object.keys(source);
	  var key, i;
	  for (i = 0; i < sourceKeys.length; i++) {
	    key = sourceKeys[i];
	    if (excluded.indexOf(key) >= 0) continue;
	    target[key] = source[key];
	  }
	  return target;
	}
	function isModifiedEvent(event) {
	  return !!(event.metaKey || event.altKey || event.ctrlKey || event.shiftKey);
	}
	function shouldProcessLinkClick(event, target) {
	  return event.button === 0 && (
	  // Ignore everything but left clicks
	  !target || target === "_self") &&
	  // Let browser handle "target=_blank" etc.
	  !isModifiedEvent(event) // Ignore clicks with modifier keys
	;
	}
	const _excluded = ["onClick", "relative", "reloadDocument", "replace", "state", "target", "to", "preventScrollReset", "viewTransition"];
	// HEY YOU! DON'T TOUCH THIS VARIABLE!
	//
	// It is replaced with the proper version at build time via a babel plugin in
	// the rollup config.
	//
	// Export a global property onto the window for React Router detection by the
	// Core Web Vitals Technology Report.  This way they can configure the `wappalyzer`
	// to detect and properly classify live websites as being built with React Router:
	// https://github.com/HTTPArchive/wappalyzer/blob/main/src/technologies/r.json
	const REACT_ROUTER_VERSION = "6";
	try {
	  window.__reactRouterVersion = REACT_ROUTER_VERSION;
	} catch (e) {
	  // no-op
	}
	//#endregion
	////////////////////////////////////////////////////////////////////////////////
	//#region Components
	////////////////////////////////////////////////////////////////////////////////
	/**
	  Webpack + React 17 fails to compile on any of the following because webpack
	  complains that `startTransition` doesn't exist in `React`:
	  * import { startTransition } from "react"
	  * import * as React from from "react";
	    "startTransition" in React ? React.startTransition(() => setState()) : setState()
	  * import * as React from from "react";
	    "startTransition" in React ? React["startTransition"](() => setState()) : setState()

	  Moving it to a constant such as the following solves the Webpack/React 17 issue:
	  * import * as React from from "react";
	    const START_TRANSITION = "startTransition";
	    START_TRANSITION in React ? React[START_TRANSITION](() => setState()) : setState()

	  However, that introduces webpack/terser minification issues in production builds
	  in React 18 where minification/obfuscation ends up removing the call of
	  React.startTransition entirely from the first half of the ternary.  Grabbing
	  this exported reference once up front resolves that issue.

	  See https://github.com/remix-run/react-router/issues/10579
	*/
	const START_TRANSITION = "startTransition";
	React[START_TRANSITION];
	const FLUSH_SYNC = "flushSync";
	ReactDOM[FLUSH_SYNC];
	const USE_ID = "useId";
	React[USE_ID];
	const isBrowser = typeof window !== "undefined" && typeof window.document !== "undefined" && typeof window.document.createElement !== "undefined";
	const ABSOLUTE_URL_REGEX = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i;
	/**
	 * The public API for rendering a history-aware `<a>`.
	 */
	const Link = /*#__PURE__*/react.forwardRef(function LinkWithRef(_ref7, ref) {
	  let {
	      onClick,
	      relative,
	      reloadDocument,
	      replace,
	      state,
	      target,
	      to,
	      preventScrollReset,
	      viewTransition
	    } = _ref7,
	    rest = _objectWithoutPropertiesLoose(_ref7, _excluded);
	  let {
	    basename
	  } = react.useContext(NavigationContext);
	  // Rendered into <a href> for absolute URLs
	  let absoluteHref;
	  let isExternal = false;
	  if (typeof to === "string" && ABSOLUTE_URL_REGEX.test(to)) {
	    // Render the absolute href server- and client-side
	    absoluteHref = to;
	    // Only check for external origins client-side
	    if (isBrowser) {
	      try {
	        let currentUrl = new URL(window.location.href);
	        let targetUrl = to.startsWith("//") ? new URL(currentUrl.protocol + to) : new URL(to);
	        let path = stripBasename(targetUrl.pathname, basename);
	        if (targetUrl.origin === currentUrl.origin && path != null) {
	          // Strip the protocol/origin/basename for same-origin absolute URLs
	          to = path + targetUrl.search + targetUrl.hash;
	        } else {
	          isExternal = true;
	        }
	      } catch (e) {
	      }
	    }
	  }
	  // Rendered into <a href> for relative URLs
	  let href = useHref(to, {
	    relative
	  });
	  let internalOnClick = useLinkClickHandler(to, {
	    replace,
	    state,
	    target,
	    preventScrollReset,
	    relative,
	    viewTransition
	  });
	  function handleClick(event) {
	    if (onClick) onClick(event);
	    if (!event.defaultPrevented) {
	      internalOnClick(event);
	    }
	  }
	  return (/*#__PURE__*/
	    // eslint-disable-next-line jsx-a11y/anchor-has-content
	    react.createElement("a", _extends({}, rest, {
	      href: absoluteHref || href,
	      onClick: isExternal || reloadDocument ? onClick : handleClick,
	      ref: ref,
	      target: target
	    }))
	  );
	});
	//#endregion
	////////////////////////////////////////////////////////////////////////////////
	//#region Hooks
	////////////////////////////////////////////////////////////////////////////////
	var DataRouterHook;
	(function (DataRouterHook) {
	  DataRouterHook["UseScrollRestoration"] = "useScrollRestoration";
	  DataRouterHook["UseSubmit"] = "useSubmit";
	  DataRouterHook["UseSubmitFetcher"] = "useSubmitFetcher";
	  DataRouterHook["UseFetcher"] = "useFetcher";
	  DataRouterHook["useViewTransitionState"] = "useViewTransitionState";
	})(DataRouterHook || (DataRouterHook = {}));
	var DataRouterStateHook;
	(function (DataRouterStateHook) {
	  DataRouterStateHook["UseFetcher"] = "useFetcher";
	  DataRouterStateHook["UseFetchers"] = "useFetchers";
	  DataRouterStateHook["UseScrollRestoration"] = "useScrollRestoration";
	})(DataRouterStateHook || (DataRouterStateHook = {}));
	// External hooks
	/**
	 * Handles the click behavior for router `<Link>` components. This is useful if
	 * you need to create custom `<Link>` components with the same click behavior we
	 * use in our exported `<Link>`.
	 */
	function useLinkClickHandler(to, _temp) {
	  let {
	    target,
	    replace: replaceProp,
	    state,
	    preventScrollReset,
	    relative,
	    viewTransition
	  } = _temp === void 0 ? {} : _temp;
	  let navigate = useNavigate();
	  let location = useLocation();
	  let path = useResolvedPath(to, {
	    relative
	  });
	  return react.useCallback(event => {
	    if (shouldProcessLinkClick(event, target)) {
	      event.preventDefault();
	      // If the URL hasn't changed, a regular <a> will do a replace instead of
	      // a push, so do the same here unless the replace prop is explicitly set
	      let replace = replaceProp !== undefined ? replaceProp : createPath(location) === createPath(path);
	      navigate(to, {
	        replace,
	        state,
	        preventScrollReset,
	        relative,
	        viewTransition
	      });
	    }
	  }, [location, navigate, path, replaceProp, state, target, to, preventScrollReset, relative, viewTransition]);
	}

	const ButtonColour = createTheme({
	  palette: {
	    primary: {
	      main: '#aeb0b3' // Replace with your custom color
	    }
	  }
	});

	const ButtonBar = () => {
	  const location = useLocation();
	  const tabs = [{
	    label: 'Aircraft',
	    path: '/'
	  }, {
	    label: 'Cargo',
	    path: '/Cargo'
	  }, {
	    label: 'Tunner 60K',
	    path: '/Tunner'
	  }, {
	    label: 'Manual',
	    path: '/PDF'
	  },
	  // { label: 'Browser', path: '/Browser' },
	  {
	    label: 'Settings',
	    path: '/Settings'
	  }];
	  const currentTab = tabs.findIndex(tab => tab.path === location.pathname);
	  return /*#__PURE__*/jsxRuntime.jsx(AppBar$1, {
	    position: "absolute",
	    sx: {
	      borderRadius: 1,
	      top: 'auto',
	      bottom: -2,
	      backgroundColor: '#343a40'
	    },
	    children: /*#__PURE__*/jsxRuntime.jsx(ThemeProvider, {
	      theme: ButtonColour,
	      children: /*#__PURE__*/jsxRuntime.jsx(Tabs$1, {
	        value: currentTab,
	        centered: true,
	        sx: {
	          indicator: {
	            display: 'none'
	          }
	        } // Hide the indicator
	        ,
	        children: tabs.map((tab, index) => /*#__PURE__*/jsxRuntime.jsxs(react.Fragment, {
	          children: [/*#__PURE__*/jsxRuntime.jsx(Tab$1, {
	            label: tab.label,
	            component: Link,
	            to: tab.path,
	            disableRipple: true,
	            sx: {
	              color: index === currentTab ? '#ffaa00' : 'inherit',
	              // Change the text color for the selected tab
	              fontSize: index === currentTab ? '17px' : '16px',
	              // Adjust the font size for the selected tab
	              boxShadow: '0px 0px 5px rgba(0, 0, 0, 0.699)',
	              fontWeight: index === currentTab ? 'bold' : 'normal'
	            }
	          }), index < tabs.length - 1 && /*#__PURE__*/jsxRuntime.jsx(Divider$1, {
	            orientation: "vertical",
	            flexItem: true
	          })]
	        }, index))
	      })
	    })
	  });
	};

	const Images = () => {
	  let [GPU] = useSimVar('L:C17_GPU_Vis', 'bool');
	  let [removeTags] = useSimVar('L:C17_RBF_TAGS', 'bool');
	  let [EnteranceDoor] = useSimVar('L:C17_Crew_Enterance', 'bool');
	  let [WXDome] = useSimVar('L:C17_Radome_Open', 'bool');
	  return /*#__PURE__*/jsxRuntime.jsx("div", {
	    className: "aircraftContainer",
	    children: /*#__PURE__*/jsxRuntime.jsxs(Box$1, {
	      sx: {
	        position: 'absolute',
	        width: 1040,
	        height: 810,
	        borderRadius: 4,
	        left: 0,
	        justifyContent: 'Left',
	        display: 'flex',
	        textAlign: 'center',
	        fontSize: 14
	      },
	      children: [/*#__PURE__*/jsxRuntime.jsx(Box$1, {
	        sx: {
	          position: 'absolute',
	          width: 2050,
	          height: 1000,
	          left: -300,
	          top: 0,
	          backgroundImage: 'url(/images/EFB/C17Base.png)',
	          backgroundPosition: 'right',
	          backgroundSize: '80%',
	          backgroundRepeat: 'no-repeat',
	          transform: 'rotate(-180deg)'
	        }
	      }), /*#__PURE__*/jsxRuntime.jsx("g", {
	        style: {
	          display: removeTags ? 'block' : 'none'
	        },
	        children: /*#__PURE__*/jsxRuntime.jsx(Box$1, {
	          sx: {
	            position: 'absolute',
	            width: 2050,
	            height: 1000,
	            left: -300,
	            top: 0,
	            backgroundImage: 'url(/images/EFB/C17RBF.png)',
	            backgroundPosition: 'right',
	            backgroundSize: '80%',
	            backgroundRepeat: 'no-repeat',
	            transform: 'rotate(-180deg)'
	          }
	        })
	      }), /*#__PURE__*/jsxRuntime.jsx("g", {
	        style: {
	          display: GPU ? 'block' : 'none'
	        },
	        children: /*#__PURE__*/jsxRuntime.jsx(Box$1, {
	          sx: {
	            position: 'absolute',
	            width: 2050,
	            height: 1000,
	            left: -300,
	            top: 0,
	            backgroundImage: 'url(/images/EFB/C17GPU.png)',
	            backgroundPosition: 'right',
	            backgroundSize: '80%',
	            backgroundRepeat: 'no-repeat',
	            transform: 'rotate(-180deg)'
	          }
	        })
	      }), /*#__PURE__*/jsxRuntime.jsx("g", {
	        style: {
	          display: WXDome ? 'none' : 'block'
	        },
	        children: /*#__PURE__*/jsxRuntime.jsx(Box$1, {
	          sx: {
	            position: 'absolute',
	            width: 2050,
	            height: 1000,
	            left: -300,
	            top: 0,
	            backgroundImage: 'url(/images/EFB/C17RadomeClosed.png)',
	            backgroundPosition: 'right',
	            backgroundSize: '80%',
	            backgroundRepeat: 'no-repeat',
	            transform: 'rotate(-180deg)'
	          }
	        })
	      }), /*#__PURE__*/jsxRuntime.jsx("g", {
	        style: {
	          display: WXDome ? 'block' : 'none'
	        },
	        children: /*#__PURE__*/jsxRuntime.jsx(Box$1, {
	          sx: {
	            position: 'absolute',
	            width: 2050,
	            height: 1000,
	            left: -300,
	            top: 0,
	            backgroundImage: 'url(/images/EFB/C17RadomeOpen.png)',
	            backgroundPosition: 'right',
	            backgroundSize: '80%',
	            backgroundRepeat: 'no-repeat',
	            transform: 'rotate(-180deg)'
	          }
	        })
	      }), /*#__PURE__*/jsxRuntime.jsx("g", {
	        style: {
	          display: EnteranceDoor ? 'block' : 'none'
	        },
	        children: /*#__PURE__*/jsxRuntime.jsx(Box$1, {
	          sx: {
	            position: 'absolute',
	            width: 2050,
	            height: 1000,
	            left: -300,
	            top: 0,
	            backgroundImage: 'url(/images/EFB/C17CrewDoorOpen.png)',
	            backgroundPosition: 'right',
	            backgroundSize: '80%',
	            backgroundRepeat: 'no-repeat',
	            transform: 'rotate(-180deg)'
	          }
	        })
	      })]
	    })
	  });
	};

	const Aircraft = () => {
	  let [removeTags, setremoveTags] = useSimVar('L:C17_RBF_EngCovers', 'bool');
	  let [removeCones, setremoveCones] = useSimVar('L:C17_RBF_ChocksCones', 'bool');
	  let [CargoLightMode, setCargoLightMode] = useSimVar('L:C17_CARGO_LGT_MODE', 'bool');
	  let [rearDoorL, setRearDoorL] = useSimVar('L:C17_PARA_L', 'bool');
	  let [rearDoorR, setRearDoorR] = useSimVar('L:C17_PARA_R', 'bool');
	  let [CargoDoor, setCargoDoor] = useSimVar('L:C17_CargoDoor_POS', 'enum');
	  let [ARSlipway, setARSlipway] = useSimVar('L:C17_UARRSI_Slipway', 'bool');
	  let [EnteranceDoor, setEnteranceDoor] = useSimVar('L:C17_Crew_Enterance', 'bool');
	  let [WXDome, setWXDome] = useSimVar('L:C17_Radome_Open', 'bool');
	  useSimVar('A:LIGHT PEDESTRAL', 'bool');
	  let [FARPSHOW, setFARPSHOW] = useSimVar('L:C17_FARPSHOW', 'bool');
	  let [FARPTANK, setFARPTANK] = useSimVar('L:C17_FARP_TANK', 'bool');
	  let [DevModeEFB] = useSimVar('L:C17_DevModeEFB', 'bool');
	  return /*#__PURE__*/jsxRuntime.jsx("div", {
	    className: "aircraftContainer",
	    children: /*#__PURE__*/jsxRuntime.jsxs(Box$1, {
	      sx: {
	        position: 'absolute',
	        width: 1040,
	        height: 810,
	        borderRadius: 4,
	        left: 0,
	        justifyContent: 'Left',
	        display: 'flex',
	        textAlign: 'center',
	        fontSize: 14
	      },
	      children: [/*#__PURE__*/jsxRuntime.jsx(Images, {}), /*#__PURE__*/jsxRuntime.jsxs(Box$1, {
	        sx: {
	          position: 'absolute',
	          width: 220,
	          height: 200,
	          backgroundColor: '#343a40',
	          borderRadius: 1,
	          left: 15,
	          top: 20,
	          boxShadow: '0px 0px 5px rgba(0, 0, 0, 0.699)',
	          justifyContent: 'start',
	          textAlign: 'center',
	          fontSize: 14,
	          padding: 1
	        },
	        children: [/*#__PURE__*/jsxRuntime.jsx("h2", {
	          style: {
	            marginTop: 0,
	            color: '#aeb0b3'
	          },
	          children: "Ground Services"
	        }), /*#__PURE__*/jsxRuntime.jsx(Stack$1, {
	          direction: "column",
	          spacing: 1,
	          children: /*#__PURE__*/jsxRuntime.jsxs(ThemeProvider, {
	            theme: ButtonColour,
	            children: [/*#__PURE__*/jsxRuntime.jsx(Button$1, {
	              onClick: () => setWXDome(!WXDome),
	              size: "large",
	              variant: WXDome ? 'contained' : 'outlined',
	              children: "WX Dome"
	            }), /*#__PURE__*/jsxRuntime.jsx(Button$1, {
	              onClick: () => setremoveTags(!removeTags),
	              size: "large",
	              variant: removeTags ? 'contained' : 'outlined',
	              children: "Engine Covers"
	            }), /*#__PURE__*/jsxRuntime.jsx(Button$1, {
	              onClick: () => setremoveCones(!removeCones),
	              size: "large",
	              variant: removeCones ? 'contained' : 'outlined',
	              children: "Cones & Chocks"
	            }), /*#__PURE__*/jsxRuntime.jsx(Button$1, {
	              onClick: () => setFARPSHOW(!FARPSHOW),
	              size: "large",
	              variant: FARPSHOW ? 'contained' : 'outlined',
	              style: {
	                display: DevModeEFB ? 'block' : 'none'
	              },
	              children: "SET UP FARP (MP)"
	            }), /*#__PURE__*/jsxRuntime.jsx(Button$1, {
	              onClick: () => setFARPTANK(!FARPTANK),
	              size: "large",
	              variant: FARPTANK ? 'contained' : 'outlined',
	              style: {
	                display: DevModeEFB ? 'block' : 'none'
	              },
	              children: "FARP - FEED TO TANK"
	            })]
	          })
	        })]
	      }), /*#__PURE__*/jsxRuntime.jsxs(ThemeProvider, {
	        theme: ButtonColour,
	        children: [/*#__PURE__*/jsxRuntime.jsx(Box$1, {
	          sx: {
	            display: 'flex',
	            '& > *': {
	              m: 1
	            },
	            left: 824,
	            top: 160,
	            position: 'absolute'
	          },
	          children: /*#__PURE__*/jsxRuntime.jsxs(ButtonGroup$1, {
	            orientation: "vertical",
	            "aria-label": "vertical outlined button group",
	            children: [/*#__PURE__*/jsxRuntime.jsx(Button$1, {
	              size: "large",
	              variant: CargoDoor === 0 ? 'contained' : 'outlined',
	              onClick: () => setCargoDoor(CargoDoor = 0),
	              children: "CLOSED"
	            }, "one"), /*#__PURE__*/jsxRuntime.jsx(Button$1, {
	              size: "large",
	              variant: CargoDoor === 50 ? 'contained' : 'outlined',
	              onClick: () => setCargoDoor(CargoDoor = 50),
	              children: "AIRDROP"
	            }, "two"), /*#__PURE__*/jsxRuntime.jsx(Button$1, {
	              size: "large",
	              variant: CargoDoor === 100 ? 'contained' : 'outlined',
	              onClick: () => setCargoDoor(CargoDoor = 100),
	              children: "GROUND"
	            }, "three")]
	          })
	        }), /*#__PURE__*/jsxRuntime.jsx(Box$1, {
	          sx: {
	            display: 'flex',
	            '& > *': {
	              m: 1
	            },
	            left: 824,
	            top: 640,
	            position: 'absolute'
	          }
	        }), /*#__PURE__*/jsxRuntime.jsx(Button$1, {
	          onClick: () => setARSlipway(!ARSlipway),
	          size: "large",
	          variant: ARSlipway ? 'contained' : 'outlined',
	          style: {
	            position: 'absolute',
	            top: '340px',
	            left: '45px',
	            margin: '10px',
	            boxShadow: '0px 0px 5px rgba(0, 0, 0, 0.699)',
	            backgroundColor: ARSlipway ? ButtonColour.palette.primary.main : '#22262a'
	          },
	          children: "A/R Slipway"
	        }), /*#__PURE__*/jsxRuntime.jsx(Button$1, {
	          onClick: () => setEnteranceDoor(!EnteranceDoor),
	          size: "large",
	          variant: EnteranceDoor ? 'contained' : 'outlined',
	          style: {
	            position: 'absolute',
	            top: '635px',
	            left: '120px',
	            margin: '10px',
	            boxShadow: '0px 0px 5px rgba(0, 0, 0, 0.699)',
	            backgroundColor: EnteranceDoor ? ButtonColour.palette.primary.main : '#22262a'
	          },
	          children: "Crew Door"
	        }), /*#__PURE__*/jsxRuntime.jsx(Button$1, {
	          onClick: () => setRearDoorR(!rearDoorR),
	          size: "large",
	          variant: rearDoorR ? 'contained' : 'outlined',
	          style: {
	            position: 'absolute',
	            top: '300px',
	            left: '620px',
	            margin: '10px',
	            boxShadow: '0px 0px 5px rgba(0, 0, 0, 0.699)',
	            backgroundColor: rearDoorR ? ButtonColour.palette.primary.main : '#22262a'
	          },
	          children: "Para Door R"
	        }), /*#__PURE__*/jsxRuntime.jsx(Button$1, {
	          onClick: () => setRearDoorL(!rearDoorL),
	          size: "large",
	          variant: rearDoorL ? 'contained' : 'outlined',
	          style: {
	            position: 'absolute',
	            top: '640px',
	            left: '620px',
	            margin: '10px',
	            boxShadow: '0px 0px 5px rgba(0, 0, 0, 0.699)',
	            backgroundColor: rearDoorL ? ButtonColour.palette.primary.main : '#22262a'
	          },
	          children: "Para Door L"
	        }), /*#__PURE__*/jsxRuntime.jsx(Box$1, {
	          sx: {
	            display: 'flex',
	            '& > *': {
	              m: 1
	            },
	            left: 884,
	            top: 645,
	            // adjust this to where you want it
	            position: 'absolute'
	          },
	          children: /*#__PURE__*/jsxRuntime.jsxs(ButtonGroup$1, {
	            orientation: "vertical",
	            "aria-label": "cargo light mode",
	            children: [/*#__PURE__*/jsxRuntime.jsx(Button$1, {
	              size: "large",
	              variant: CargoLightMode === 0 ? 'contained' : 'outlined',
	              onClick: () => setCargoLightMode(0),
	              children: "DAY"
	            }), /*#__PURE__*/jsxRuntime.jsx(Button$1, {
	              size: "large",
	              variant: CargoLightMode === 1 ? 'contained' : 'outlined',
	              onClick: () => setCargoLightMode(1),
	              sx: {
	                backgroundColor: CargoLightMode === 1 ? '#8B0000' : undefined
	              },
	              children: "NIGHT"
	            })]
	          })
	        })]
	      })]
	    })
	  });
	};

	const Browser = () => {
	  const [url, setUrl] = react.useState("https://www.bing.com");
	  const [input, setInput] = react.useState("https://www.bing.com");
	  const goToPage = () => {
	    let formatted = input;
	    if (!formatted.startsWith("http://") && !formatted.startsWith("https://")) {
	      formatted = "https://" + formatted;
	    }
	    setUrl(formatted);
	  };
	  return /*#__PURE__*/jsxRuntime.jsxs("div", {
	    children: [/*#__PURE__*/jsxRuntime.jsxs("div", {
	      style: {
	        marginBottom: "8px"
	      },
	      children: [/*#__PURE__*/jsxRuntime.jsx("input", {
	        type: "text",
	        value: input,
	        onChange: e => setInput(e.target.value),
	        style: {
	          width: "900px",
	          padding: "6px"
	        }
	      }), /*#__PURE__*/jsxRuntime.jsx("button", {
	        onClick: goToPage,
	        style: {
	          marginLeft: "6px",
	          padding: "6px 10px"
	        },
	        children: "Go"
	      })]
	    }), /*#__PURE__*/jsxRuntime.jsx("iframe", {
	      width: "1040",
	      height: "810",
	      src: url,
	      frameBorder: "0",
	      title: "browser"
	    })]
	  });
	};

	const EfbPower = _ref2 => {
	  let {
	    localVar,
	    children
	  } = _ref2;
	  const [isOn] = useSimVar("L:".concat(localVar), 'bool');
	  if (isOn) return null;else return /*#__PURE__*/jsxRuntime.jsx("div", {
	    children: children
	  });
	};

	const Settings = () => {
	  let [DevModeEFB, setDevModeEFB] = useSimVar('L:C17_DevModeEFB', 'bool');
	  let [brightnessEFB, setbrightnessEFB] = useSimVar('L:C17_EFB_Brightness', 'enum');
	  const handleChangeBrightness = (event, newValue) => {
	    setbrightnessEFB(newValue);
	  };
	  let [MasterVolume, setMasterVolume] = useSimVar('L:C17_Volume_Exterior', 'enum');
	  let [EngineVolume, setEngineVolume] = useSimVar('L:C17_Volume_Engine', 'enum');
	  let [AuralVolume, setAuralVolume] = useSimVar('L:C17_Volume_Aurals', 'enum');
	  let [CockpitVolume, setCockpitVolume] = useSimVar('L:C17_Volume_Cockpit', 'enum');
	  let [EngInCockpitVolume, setEngInCockpitVolume] = useSimVar('L:C17_Volume_EngInCockpit', 'enum');
	  const handleMasterVolume = (event, newValue) => {
	    setMasterVolume(newValue);
	  };
	  const handleEngineVolume = (event, newValue) => {
	    setEngineVolume(newValue);
	  };
	  const handleAuralVolume = (event, newValue) => {
	    setAuralVolume(newValue);
	  };
	  const handleCockpitVolume = (event, newValue) => {
	    setCockpitVolume(newValue);
	  };
	  const handleEngInCockpitVolume = (event, newValue) => {
	    setEngInCockpitVolume(newValue);
	  };
	  return /*#__PURE__*/jsxRuntime.jsxs("div", {
	    className: "settingsContainer",
	    children: [/*#__PURE__*/jsxRuntime.jsxs(Box$1, {
	      sx: {
	        position: 'absolute',
	        width: 420,
	        height: 170,
	        backgroundColor: '#343a40',
	        borderRadius: 1,
	        left: 300,
	        top: 20,
	        boxShadow: '0px 0px 5px rgba(0, 0, 0, 0.699)',
	        justifyContent: 'start',
	        textAlign: 'center',
	        fontSize: 14,
	        padding: 2
	      },
	      children: [/*#__PURE__*/jsxRuntime.jsx("h2", {
	        style: {
	          marginTop: 0,
	          color: '#aeb0b3'
	        },
	        children: "EFB Brightness"
	      }), /*#__PURE__*/jsxRuntime.jsx(Stack$1, {
	        direction: "column",
	        spacing: 1,
	        children: /*#__PURE__*/jsxRuntime.jsxs(ThemeProvider, {
	          theme: ButtonColour,
	          children: [/*#__PURE__*/jsxRuntime.jsx(Slider$1, {
	            "aria-labelledby": "brightness",
	            value: brightnessEFB,
	            onChange: handleChangeBrightness,
	            sx: {
	              color: 'orange',
	              // Set the color to orange
	              "& .MuiSlider-thumb": {
	                backgroundColor: '#ffaa00' // Set the color of the slider thumb to orange
	              }
	            }
	          }), /*#__PURE__*/jsxRuntime.jsx(Button$1, {
	            onClick: () => setDevModeEFB(!DevModeEFB),
	            size: "large",
	            variant: DevModeEFB ? 'contained' : 'outlined',
	            children: "EXPERIMENTAL MODE"
	          }), /*#__PURE__*/jsxRuntime.jsx("h3", {
	            style: {
	              marginBottom: 5,
	              marginTop: 5,
	              color: '#aeb0b3'
	            },
	            children: "Use Right-Alt to pop this display out"
	          })]
	        })
	      })]
	    }), /*#__PURE__*/jsxRuntime.jsx(Box$1, {
	      sx: {
	        position: 'absolute',
	        width: 420,
	        height: 390,
	        backgroundColor: '#343a40',
	        borderRadius: 1,
	        left: 300,
	        top: 260,
	        boxShadow: '0px 0px 5px rgba(0, 0, 0, 0.699)',
	        justifyContent: 'start',
	        textAlign: 'center',
	        fontSize: 14,
	        padding: 2,
	        marginBottom: 5
	      },
	      children: /*#__PURE__*/jsxRuntime.jsx(Stack$1, {
	        direction: "column",
	        spacing: 1,
	        children: /*#__PURE__*/jsxRuntime.jsxs(ThemeProvider, {
	          theme: ButtonColour,
	          children: [/*#__PURE__*/jsxRuntime.jsx("h2", {
	            style: {
	              marginTop: 0,
	              color: 'Red'
	            },
	            children: "INOP"
	          }), /*#__PURE__*/jsxRuntime.jsx("h2", {
	            style: {
	              marginTop: 0,
	              color: '#aeb0b3'
	            },
	            children: "Exterior Volume"
	          }), /*#__PURE__*/jsxRuntime.jsx(Slider$1, {
	            "aria-labelledby": "brightness",
	            value: MasterVolume,
	            onChange: handleMasterVolume,
	            sx: {
	              color: 'orange',
	              // Set the color to orange
	              "& .MuiSlider-thumb": {
	                backgroundColor: '#ffaa00' // Set the color of the slider thumb to orange
	              }
	            }
	          }), /*#__PURE__*/jsxRuntime.jsx("h2", {
	            style: {
	              marginTop: 0,
	              color: '#aeb0b3'
	            },
	            children: "Engine Volume"
	          }), /*#__PURE__*/jsxRuntime.jsx(Slider$1, {
	            "aria-labelledby": "brightness",
	            value: EngineVolume,
	            onChange: handleEngineVolume,
	            sx: {
	              color: 'orange',
	              // Set the color to orange
	              "& .MuiSlider-thumb": {
	                backgroundColor: '#ffaa00' // Set the color of the slider thumb to orange
	              }
	            }
	          }), /*#__PURE__*/jsxRuntime.jsx("h2", {
	            style: {
	              marginTop: 0,
	              color: '#aeb0b3'
	            },
	            children: "Aural Volume"
	          }), /*#__PURE__*/jsxRuntime.jsx(Slider$1, {
	            "aria-labelledby": "brightness",
	            value: AuralVolume,
	            onChange: handleAuralVolume,
	            sx: {
	              color: 'orange',
	              // Set the color to orange
	              "& .MuiSlider-thumb": {
	                backgroundColor: '#ffaa00' // Set the color of the slider thumb to orange
	              }
	            }
	          }), /*#__PURE__*/jsxRuntime.jsx("h2", {
	            style: {
	              marginTop: 0,
	              color: '#aeb0b3'
	            },
	            children: "Cockpit Volume"
	          }), /*#__PURE__*/jsxRuntime.jsx(Slider$1, {
	            "aria-labelledby": "brightness",
	            value: CockpitVolume,
	            onChange: handleCockpitVolume,
	            sx: {
	              color: 'orange',
	              // Set the color to orange
	              "& .MuiSlider-thumb": {
	                backgroundColor: '#ffaa00' // Set the color of the slider thumb to orange
	              }
	            }
	          }), /*#__PURE__*/jsxRuntime.jsx("h2", {
	            style: {
	              marginTop: 0,
	              color: '#aeb0b3'
	            },
	            children: "Engine In-Cockpit Volume"
	          }), /*#__PURE__*/jsxRuntime.jsx(Slider$1, {
	            "aria-labelledby": "brightness",
	            value: EngInCockpitVolume,
	            onChange: handleEngInCockpitVolume,
	            sx: {
	              color: 'orange',
	              // Set the color to orange
	              "& .MuiSlider-thumb": {
	                backgroundColor: '#ffaa00' // Set the color of the slider thumb to orange
	              }
	            }
	          })]
	        })
	      })
	    })]
	  });
	};

	const GetImageFromPDF = props => {
	  let page1Src;
	  let page2Src;
	  let pageSrc;
	  if (props.FMMode === false) {
	    page1Src = "/Images/FM/DeltaSim C17 MASTER_page-00".concat(String(props.page).padStart(2, '0'), ".jpg");
	    page2Src = "/Images/FM/DeltaSim C17 MASTER_page-00".concat(String(props.page + 1).padStart(2, '0'), ".jpg");
	  } else {
	    pageSrc = "/Images/FM/C17_Checklist-images-".concat(String(Math.floor(props.page / 2)), ".jpg");
	  }
	  return /*#__PURE__*/jsxRuntime.jsxs("div", {
	    children: [/*#__PURE__*/jsxRuntime.jsx("div", {
	      style: {
	        visibility: props.FMMode ? 'visible' : 'hidden'
	      },
	      children: /*#__PURE__*/jsxRuntime.jsx("img", {
	        className: "".concat(props.invertColors ? 'invert' : ''),
	        src: pageSrc,
	        alt: "Page ".concat(props.page),
	        style: {
	          maxWidth: '100%',
	          marginTop: '20px'
	        }
	      })
	    }), /*#__PURE__*/jsxRuntime.jsxs("div", {
	      style: {
	        paddingTop: '30px',
	        display: 'flex',
	        visibility: props.FMMode ? 'hidden' : 'visible'
	      },
	      children: [/*#__PURE__*/jsxRuntime.jsx("div", {
	        style: {
	          flex: 1
	        },
	        children: /*#__PURE__*/jsxRuntime.jsx("img", {
	          className: "".concat(props.invertColors ? 'invert' : ''),
	          src: page1Src,
	          alt: "Page ".concat(props.page),
	          style: {
	            maxWidth: '100%'
	          }
	        })
	      }), /*#__PURE__*/jsxRuntime.jsx("div", {
	        style: {
	          flex: 1
	        },
	        children: /*#__PURE__*/jsxRuntime.jsx("img", {
	          className: "".concat(props.invertColors ? 'invert' : ''),
	          src: page2Src,
	          alt: "Page ".concat(props.page + 1),
	          style: {
	            maxWidth: '100%'
	          }
	        })
	      })]
	    }), /*#__PURE__*/jsxRuntime.jsx("div", {})]
	  });
	};

	const MANUAL = () => {
	  const [currentPage, setCurrentPage] = react.useState(1);
	  const [_, forceReRender] = react.useReducer(x => x + 1, 0);
	  const [bookmarks, setBookmarks] = react.useState(() => {
	    var saved = localStorage.getItem('bookmarks');
	    const initalValue = JSON.parse(saved);
	    return initalValue || [];
	  });
	  const [invert, setInvert] = useSimVar('L:C17_EFB_FM_INVERT', 'bool');
	  const totalPages = 68; // Total number of images
	  const [FMMode, setFMMode] = useSimVar('L:C17_EFB_FM_TYPE', 'bool');
	  const navigateToPage = pageNumber => {
	    if (pageNumber >= 1 && pageNumber <= totalPages) {
	      setCurrentPage(pageNumber);
	    }
	  };
	  const handleNextPage = () => {
	    navigateToPage(currentPage + 2);
	  };
	  const handleInvert = () => {
	    setInvert(!invert);
	  };
	  const handlePreviousPage = () => {
	    navigateToPage(currentPage - 2);
	  };
	  const bookmarkPageAdd = page => {
	    if (bookmarks.includes(page)) {
	      console.log('already a bookmark');
	      return;
	    }
	    let prev = bookmarks;
	    prev.push(page);
	    setBookmarks(prev);
	    forceReRender();
	  };
	  const bookmarkPageRemove = page => {
	    if (bookmarks.length === 0) {
	      bookmarks.shift();
	      return;
	    }
	    const index = bookmarks.indexOf(page);
	    bookmarks.splice(index, 1);
	    setBookmarks(bookmarks);
	    forceReRender();
	  };
	  react.useEffect(() => {
	    localStorage.setItem('bookmarks', JSON.stringify(bookmarks));
	  }, [bookmarks]);
	  return /*#__PURE__*/jsxRuntime.jsxs("div", {
	    className: "PDFContainer",
	    children: [/*#__PURE__*/jsxRuntime.jsx("g", {
	      children: /*#__PURE__*/jsxRuntime.jsx(GetImageFromPDF, {
	        invertColors: invert,
	        page: currentPage,
	        FMMode: FMMode
	      })
	    }), /*#__PURE__*/jsxRuntime.jsx(ThemeProvider, {
	      theme: ButtonColour,
	      children: /*#__PURE__*/jsxRuntime.jsx(Box$1, {
	        sx: {
	          position: 'absolute',
	          width: 1040,
	          height: 40,
	          left: 200,
	          top: 710,
	          justifyContent: 'Left',
	          display: 'flex',
	          textAlign: 'center',
	          fontSize: 14
	        },
	        children: /*#__PURE__*/jsxRuntime.jsxs(Stack$1, {
	          direction: "row",
	          spacing: 1,
	          children: [/*#__PURE__*/jsxRuntime.jsx(Button$1, {
	            size: "small",
	            variant: "contained",
	            onClick: handlePreviousPage,
	            children: "<"
	          }), /*#__PURE__*/jsxRuntime.jsxs("h2", {
	            style: {
	              color: '#aeb0b3'
	            },
	            children: ["Page ", currentPage, " and ", currentPage + 1, " of ", totalPages]
	          }), /*#__PURE__*/jsxRuntime.jsx(Button$1, {
	            size: "small",
	            variant: "contained",
	            onClick: handleInvert,
	            children: "Invert Colors"
	          }), /*#__PURE__*/jsxRuntime.jsx(Button$1, {
	            size: "small",
	            variant: "contained",
	            onClick: () => setFMMode(!FMMode),
	            children: FMMode ? 'Flight Manual' : 'Checklist'
	          }), /*#__PURE__*/jsxRuntime.jsxs(Button$1, {
	            size: "small",
	            variant: "contained",
	            onClick: () => bookmarks.includes(currentPage) ? bookmarkPageRemove(currentPage) : bookmarkPageAdd(currentPage),
	            children: [bookmarks.includes(currentPage) ? 'Remove' : 'Add', " Bookmark"]
	          }), /*#__PURE__*/jsxRuntime.jsx(Button$1, {
	            size: "small",
	            variant: "contained",
	            onClick: handleNextPage,
	            children: ">"
	          })]
	        })
	      })
	    })]
	  });
	};

	var _utils = /*@__PURE__*/getAugmentedNamespace(utils);

	var createSvgIcon = createCommonjsModule(function (module, exports) {
	  'use client';

	  Object.defineProperty(exports, "__esModule", {
	    value: true
	  });
	  Object.defineProperty(exports, "default", {
	    enumerable: true,
	    get: function () {
	      return _utils.createSvgIcon;
	    }
	  });
	});

	var require$$0 = createSvgIcon;

	var CameraAlt = createCommonjsModule(function (module, exports) {
	  "use client";

	  Object.defineProperty(exports, "__esModule", {
	    value: true
	  });
	  exports.default = void 0;
	  var _createSvgIcon = interopRequireDefault(require$$0);
	  exports.default = (0, _createSvgIcon.default)([/*#__PURE__*/(0, jsxRuntime.jsx)("circle", {
	    cx: "12",
	    cy: "12",
	    r: "3.2"
	  }, "0"), /*#__PURE__*/(0, jsxRuntime.jsx)("path", {
	    d: "M9 2 7.17 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2h-3.17L15 2zm3 15c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5"
	  }, "1")], 'CameraAlt');
	});
	var CameraAltIcon = /*@__PURE__*/getDefaultExportFromCjs(CameraAlt);

	const ImagesCargo = () => {
	  useSimVar('L:C17_GPU_Vis', 'bool');
	  let [cargoMode, setCargoMode] = useSimVar('L:C17_PAYLOAD_MODE', 'BOOL');
	  const [FwdCargo_Station, setFwdCargo_Station] = useSimVar('PAYLOAD STATION WEIGHT:3', 'pounds');
	  const [AftCargo_Station, setAftCargo_Station] = useSimVar('PAYLOAD STATION WEIGHT:4', 'pounds');
	  useSimVar('L:C17_RBF_TAGS', 'bool');
	  useSimVar('L:C17_Crew_Enterance', 'bool');
	  useSimVar('L:C17_Radome_Open', 'bool');
	  const isPallet = FwdCargo_Station >= 5000 && FwdCargo_Station < 15000 && cargoMode === 0;
	  const isISU = FwdCargo_Station >= 15000 && FwdCargo_Station < 23000 && cargoMode === 0;
	  const isUH60 = FwdCargo_Station >= 23000 && FwdCargo_Station < 40000 && cargoMode === 0;
	  const isFuel = FwdCargo_Station >= 40000 && cargoMode === 0;
	  const isADSCargo = FwdCargo_Station >= 10000 && AftCargo_Station >= 10000 && cargoMode === 1;
	  return /*#__PURE__*/jsxRuntime.jsxs("div", {
	    className: "aircraftContainer",
	    children: [/*#__PURE__*/jsxRuntime.jsx(Box$1, {
	      sx: {
	        position: 'absolute',
	        width: 1040,
	        height: 810,
	        borderRadius: 4,
	        left: 0,
	        justifyContent: 'Left',
	        display: 'flex',
	        textAlign: 'center',
	        fontSize: 14
	      },
	      children: /*#__PURE__*/jsxRuntime.jsx(Box$1, {
	        sx: {
	          position: 'absolute',
	          width: 1280,
	          height: 1200,
	          left: -252,
	          top: 0,
	          backgroundImage: 'url(/images/EFB/Cargoflooring.svg)',
	          backgroundPosition: 'right',
	          backgroundSize: '80%',
	          backgroundRepeat: 'no-repeat',
	          transform: 'rotate(0deg)'
	        }
	      })
	    }), /*#__PURE__*/jsxRuntime.jsx(Box$1, {
	      sx: {
	        position: 'absolute',
	        width: 1280,
	        height: 1200,
	        left: -252,
	        top: 0,
	        backgroundImage: isUH60 ? 'url(/images/EFB/UH60.png)' : 'none',
	        backgroundPosition: 'right',
	        backgroundSize: '80%',
	        backgroundRepeat: 'no-repeat',
	        transform: 'rotate(0deg)'
	      }
	    }), /*#__PURE__*/jsxRuntime.jsx(Box$1, {
	      sx: {
	        position: 'absolute',
	        width: 1280,
	        height: 1200,
	        left: -252,
	        top: 0,
	        backgroundImage: isPallet ? 'url(/images/EFB/Palletized.png)' : 'none',
	        backgroundPosition: 'right',
	        backgroundSize: '80%',
	        backgroundRepeat: 'no-repeat',
	        transform: 'rotate(0deg)'
	      }
	    }), /*#__PURE__*/jsxRuntime.jsx(Box$1, {
	      sx: {
	        position: 'absolute',
	        width: 1280,
	        height: 1200,
	        left: -252,
	        top: 0,
	        backgroundImage: isISU ? 'url(/images/EFB/ISU.png)' : 'none',
	        backgroundPosition: 'right',
	        backgroundSize: '80%',
	        backgroundRepeat: 'no-repeat',
	        transform: 'rotate(0deg)'
	      }
	    }), /*#__PURE__*/jsxRuntime.jsx(Box$1, {
	      sx: {
	        position: 'absolute',
	        width: 1280,
	        height: 1200,
	        left: -252,
	        top: 0,
	        backgroundImage: isFuel ? 'url(/images/EFB/FuelBladder.png)' : 'none',
	        backgroundPosition: 'right',
	        backgroundSize: '80%',
	        backgroundRepeat: 'no-repeat',
	        transform: 'rotate(0deg)'
	      }
	    }), /*#__PURE__*/jsxRuntime.jsx(Box$1, {
	      sx: {
	        position: 'absolute',
	        width: 1280,
	        height: 1200,
	        left: -252,
	        top: 0,
	        backgroundImage: isADSCargo ? 'url(/images/EFB/Pallet_ADS.png)' : 'none',
	        backgroundPosition: 'right',
	        backgroundSize: '80%',
	        backgroundRepeat: 'no-repeat',
	        transform: 'rotate(0deg)'
	      }
	    })]
	  });
	};

	const Cargo = () => {
	  let [cargoMode, setCargoMode] = useSimVar('L:C17_PAYLOAD_MODE', 'BOOL');
	  const [ac_on_ground] = useSimVar('SIM ON GROUND', 'bool');
	  let [airdrop_control_mode, setairdrop_control_mode] = useSimVar('L:C17_AD_MODE', 'bool');
	  const [fp_Waypoint_count] = useSimVar('GPS FLIGHT PLAN WP COUNT', 'number');
	  let [Airdrop_drop_WP, setAirdrop_drop_WP] = useSimVar('L:C17_AD_DROP_WP', 'enum');
	  let [FwdCargo_Station, setFwdCargo_Station] = useSimVar('PAYLOAD STATION WEIGHT:3', 'pounds');
	  let [AftCargo_Station, setAftCargo_Station] = useSimVar('PAYLOAD STATION WEIGHT:4', 'pounds');
	  useSimVar('L:C17_Radome_Open', 'bool');
	  let [CargoHoldFlood, setCargoHoldFlood] = useSimVar('K:LIGHT_POTENTIOMETER_18_SET', 'number');
	  let [CargoLightMode, setCargoLightMode] = useSimVar('L:C17_CARGO_LGT_MODE', 'bool');
	  let [camera_instrument_index, setcamera_instrument_index] = useSimVar('A:CAMERA VIEW TYPE AND INDEX:1', 'enum');
	  let [camera_substate, setcamera_substate] = useSimVar('A:CAMERA VIEW TYPE AND INDEX', 'enum');
	  useSimVar('C:fs9gps:FlightPlanWaypointsNumber', 'number');
	  const isEmpty = FwdCargo_Station < 5000 && AftCargo_Station < 5000;
	  const isPallet = FwdCargo_Station >= 5000 && FwdCargo_Station < 15000;
	  const isISU = FwdCargo_Station >= 15000 && FwdCargo_Station < 23000;
	  const isUH60 = FwdCargo_Station >= 23000 && FwdCargo_Station < 40000;
	  const isFuel = FwdCargo_Station >= 40000;
	  const isADSCargo = FwdCargo_Station >= 10000 && AftCargo_Station >= 10000;

	  // (&gt;A:CAMERA VIEW TYPE AND INDEX:1, enum)
	  return /*#__PURE__*/jsxRuntime.jsx("div", {
	    className: "aircraftContainer",
	    children: /*#__PURE__*/jsxRuntime.jsxs(Box$1, {
	      sx: {
	        position: 'absolute',
	        width: 1040,
	        height: 810,
	        borderRadius: 4,
	        left: 0,
	        justifyContent: 'Left',
	        display: 'flex',
	        textAlign: 'center',
	        fontSize: 14
	      },
	      children: [/*#__PURE__*/jsxRuntime.jsx(ImagesCargo, {}), /*#__PURE__*/jsxRuntime.jsx(Box$1, {
	        sx: {
	          position: 'absolute',
	          width: 240,
	          height: 180,
	          backgroundColor: '#343a40',
	          borderRadius: 1,
	          left: 15,
	          top: 15,
	          boxShadow: '0px 0px 5px rgba(0, 0, 0, 0.699)',
	          justifyContent: 'start',
	          display: 'flex',
	          flexDirection: 'column',
	          textAlign: 'center',
	          fontSize: 14,
	          padding: 1
	        },
	        children: /*#__PURE__*/jsxRuntime.jsx(Stack$1, {
	          direction: "column",
	          spacing: 1,
	          children: /*#__PURE__*/jsxRuntime.jsxs(ThemeProvider, {
	            theme: ButtonColour,
	            children: [/*#__PURE__*/jsxRuntime.jsx("h3", {
	              style: {
	                marginTop: 0,
	                color: '#aeb0b3'
	              },
	              children: "Cargo Bay Lighting"
	            }), /*#__PURE__*/jsxRuntime.jsxs(ButtonGroup$1, {
	              variant: "outlined",
	              fullWidth: true,
	              children: [/*#__PURE__*/jsxRuntime.jsx(Button$1, {
	                onClick: () => setCargoHoldFlood(0),
	                children: "Off"
	              }), /*#__PURE__*/jsxRuntime.jsx(Button$1, {
	                onClick: () => setCargoHoldFlood(40),
	                children: "Dim"
	              }), /*#__PURE__*/jsxRuntime.jsx(Button$1, {
	                onClick: () => setCargoHoldFlood(100),
	                children: "Bright"
	              })]
	            }), /*#__PURE__*/jsxRuntime.jsxs(ButtonGroup$1, {
	              variant: "outlined",
	              fullWidth: true,
	              children: [/*#__PURE__*/jsxRuntime.jsx(Button$1, {
	                size: "medium",
	                variant: CargoLightMode === 0 ? 'contained' : 'outlined',
	                onClick: () => setCargoLightMode(CargoLightMode = 0),
	                children: "DAY"
	              }, "one"), /*#__PURE__*/jsxRuntime.jsx(Button$1, {
	                sx: {
	                  backgroundColor: CargoLightMode === 0 ? 'transparent' : '#8B0000'
	                },
	                size: "medium",
	                variant: CargoLightMode === 1 ? 'contained' : 'outlined',
	                onClick: () => setCargoLightMode(CargoLightMode = 1),
	                children: "NIGHT"
	              }, "two")]
	            })]
	          })
	        })
	      }), /*#__PURE__*/jsxRuntime.jsxs(ThemeProvider, {
	        theme: ButtonColour,
	        children: [/*#__PURE__*/jsxRuntime.jsxs(Box$1, {
	          sx: {
	            position: 'absolute',
	            width: 600,
	            height: 155,
	            backgroundColor: '#343a40',
	            borderRadius: 1,
	            left: 15,
	            top: 310,
	            boxShadow: '0px 0px 5px rgba(0, 0, 0, 0.699)',
	            justifyContent: 'start',
	            display: 'flex',
	            flexDirection: 'column',
	            textAlign: 'center',
	            fontSize: 14,
	            padding: 1
	          },
	          children: [/*#__PURE__*/jsxRuntime.jsx("h3", {
	            style: {
	              marginTop: 0,
	              color: '#aeb0b3'
	            },
	            children: "Payload Options"
	          }), /*#__PURE__*/jsxRuntime.jsxs(Stack$1, {
	            direction: "column",
	            spacing: 1,
	            sx: {
	              opacity: !ac_on_ground ? 0.4 : 1,
	              pointerEvents: !ac_on_ground ? "none" : "auto"
	            },
	            children: [/*#__PURE__*/jsxRuntime.jsxs(ButtonGroup$1, {
	              fullWidth: true,
	              orientation: "horizontal",
	              "aria-label": "horizontal outlined button group",
	              children: [/*#__PURE__*/jsxRuntime.jsx(Button$1, {
	                size: "large",
	                variant: cargoMode === 0 ? 'contained' : 'outlined',
	                onClick: () => setCargoMode(0),
	                children: "STATIC CARGO"
	              }), /*#__PURE__*/jsxRuntime.jsx(Button$1, {
	                size: "large",
	                variant: cargoMode === 1 ? 'contained' : 'outlined',
	                onClick: () => setCargoMode(1),
	                children: "AIRDROP CARGO"
	              })]
	            }), cargoMode === 0 && /*#__PURE__*/jsxRuntime.jsxs(ButtonGroup$1, {
	              fullWidth: true,
	              orientation: "horizontal",
	              "aria-label": "horizontal outlined button group",
	              children: [/*#__PURE__*/jsxRuntime.jsx(Button$1, {
	                size: "medium",
	                variant: isEmpty ? 'contained' : 'outlined',
	                onClick: () => {
	                  setFwdCargo_Station(0);
	                  setAftCargo_Station(0);
	                },
	                children: "EMPTY"
	              }), /*#__PURE__*/jsxRuntime.jsx(Button$1, {
	                size: "medium",
	                variant: isPallet ? 'contained' : 'outlined',
	                onClick: () => {
	                  setFwdCargo_Station(14000);
	                  setAftCargo_Station(14000);
	                },
	                children: "PALLET"
	              }), /*#__PURE__*/jsxRuntime.jsx(Button$1, {
	                size: "medium",
	                variant: isISU ? 'contained' : 'outlined',
	                onClick: () => {
	                  setFwdCargo_Station(22000);
	                  setAftCargo_Station(22000);
	                },
	                children: "ISU"
	              }), /*#__PURE__*/jsxRuntime.jsx(Button$1, {
	                size: "medium",
	                variant: isUH60 ? 'contained' : 'outlined',
	                onClick: () => {
	                  setFwdCargo_Station(35000);
	                  setAftCargo_Station(35000);
	                },
	                children: "UH-60"
	              }), /*#__PURE__*/jsxRuntime.jsx(Button$1, {
	                size: "medium",
	                variant: isFuel ? 'contained' : 'outlined',
	                onClick: () => {
	                  setFwdCargo_Station(50000);
	                  setAftCargo_Station(50000);
	                },
	                children: "FUEL BLADDER"
	              })]
	            }), cargoMode === 1 && /*#__PURE__*/jsxRuntime.jsxs(ButtonGroup$1, {
	              fullWidth: true,
	              orientation: "horizontal",
	              "aria-label": "horizontal outlined button group",
	              children: [/*#__PURE__*/jsxRuntime.jsx(Button$1, {
	                size: "medium",
	                variant: isEmpty ? 'contained' : 'outlined',
	                onClick: () => {
	                  setFwdCargo_Station(0);
	                  setAftCargo_Station(0);
	                },
	                children: "EMPTY"
	              }), /*#__PURE__*/jsxRuntime.jsx(Button$1, {
	                size: "medium",
	                variant: isADSCargo ? 'contained' : 'outlined',
	                onClick: () => {
	                  setFwdCargo_Station(12000);
	                  setAftCargo_Station(12000);
	                },
	                children: "PALLET"
	              })]
	            })]
	          })]
	        }), cargoMode === 1 && isADSCargo && /*#__PURE__*/jsxRuntime.jsxs(Box$1, {
	          sx: {
	            position: 'absolute',
	            width: 350,
	            height: 155,
	            backgroundColor: '#343a40',
	            borderRadius: 1,
	            left: 650,
	            top: 310,
	            boxShadow: '0px 0px 5px rgba(0, 0, 0, 0.699)',
	            justifyContent: 'start',
	            display: 'flex',
	            flexDirection: 'column',
	            textAlign: 'center',
	            fontSize: 14,
	            padding: 1
	          },
	          children: [/*#__PURE__*/jsxRuntime.jsx("h3", {
	            style: {
	              marginTop: 0,
	              color: '#aeb0b3'
	            },
	            children: "Airdrop Configuration"
	          }), /*#__PURE__*/jsxRuntime.jsxs(Stack$1, {
	            direction: "column",
	            spacing: 1,
	            children: [/*#__PURE__*/jsxRuntime.jsxs(ButtonGroup$1, {
	              fullWidth: true,
	              orientation: "horizontal",
	              "aria-label": "horizontal outlined button group",
	              children: [/*#__PURE__*/jsxRuntime.jsx(Button$1, {
	                size: "medium",
	                variant: airdrop_control_mode === 1 ? 'contained' : 'outlined',
	                onClick: () => setairdrop_control_mode(1),
	                children: "MANUAL DROP"
	              }), /*#__PURE__*/jsxRuntime.jsx(Button$1, {
	                size: "medium",
	                variant: airdrop_control_mode === 0 ? 'contained' : 'outlined',
	                onClick: () => setairdrop_control_mode(0),
	                children: "AUTO DROP"
	              })]
	            }), /*#__PURE__*/jsxRuntime.jsxs(Stack$1, {
	              direction: "column",
	              spacing: 0.5,
	              sx: {
	                opacity: airdrop_control_mode === 1 ? 0.4 : 1,
	                pointerEvents: airdrop_control_mode === 1 ? "none" : "auto"
	              },
	              children: [/*#__PURE__*/jsxRuntime.jsx("h3", {
	                style: {
	                  marginTop: 0,
	                  color: '#aeb0b3'
	                },
	                children: "Autodrop WP Select"
	              }), /*#__PURE__*/jsxRuntime.jsxs(ButtonGroup$1, {
	                fullWidth: true,
	                children: [/*#__PURE__*/jsxRuntime.jsx(Button$1, {
	                  disabled: true,
	                  sx: {
	                    width: 400
	                  },
	                  children: /*#__PURE__*/jsxRuntime.jsx(Typography$1, {
	                    sx: {
	                      color: '#aeb0b3'
	                    },
	                    children: Airdrop_drop_WP
	                  })
	                }), /*#__PURE__*/jsxRuntime.jsx(Button$1, {
	                  onClick: () => setAirdrop_drop_WP(Math.max(1, Airdrop_drop_WP - 1)),
	                  children: "-"
	                }), /*#__PURE__*/jsxRuntime.jsx(Button$1, {
	                  onClick: () => setAirdrop_drop_WP(Math.min(fp_Waypoint_count, Airdrop_drop_WP + 1)),
	                  children: "+"
	                })]
	              })]
	            })]
	          })]
	        }), /*#__PURE__*/jsxRuntime.jsx(Button$1, {
	          startIcon: /*#__PURE__*/jsxRuntime.jsx(CameraAltIcon, {}),
	          onClick: () => {
	            setcamera_instrument_index(8);
	            setcamera_substate(2);
	          },
	          size: "large",
	          variant: "outlined",
	          style: {
	            position: 'absolute',
	            top: '700px',
	            left: '45px',
	            margin: '10px',
	            boxShadow: '0px 0px 5px rgba(0, 0, 0, 0.699)'
	          },
	          children: "Loadmaster"
	        }), /*#__PURE__*/jsxRuntime.jsx(Button$1, {
	          startIcon: /*#__PURE__*/jsxRuntime.jsx(CameraAltIcon, {}),
	          onClick: () => {
	            setcamera_instrument_index(7);
	            setcamera_substate(2);
	          },
	          size: "large",
	          variant: "outlined",
	          style: {
	            position: 'absolute',
	            top: '700px',
	            left: '667px',
	            margin: '10px',
	            boxShadow: '0px 0px 5px rgba(0, 0, 0, 0.699)'
	          },
	          children: "Cargo Door"
	        })]
	      })]
	    })
	  });
	};

	function ownKeys(e, r) { var t = Object.keys(e); if (Object.getOwnPropertySymbols) { var o = Object.getOwnPropertySymbols(e); r && (o = o.filter(function (r) { return Object.getOwnPropertyDescriptor(e, r).enumerable; })), t.push.apply(t, o); } return t; }
	function _objectSpread(e) { for (var r = 1; r < arguments.length; r++) { var t = null != arguments[r] ? arguments[r] : {}; r % 2 ? ownKeys(Object(t), !0).forEach(function (r) { _defineProperty(e, r, t[r]); }) : Object.getOwnPropertyDescriptors ? Object.defineProperties(e, Object.getOwnPropertyDescriptors(t)) : ownKeys(Object(t)).forEach(function (r) { Object.defineProperty(e, r, Object.getOwnPropertyDescriptor(t, r)); }); } return e; }
	const stages = ['Ready to dispatch', 'Checking ramp clearance', 'Calling loader', 'Approaching ramp', 'Matching deck height', 'Transferring pallets', 'Checking payload', 'Lowering deck', 'Backing clear', 'Load complete', 'Service stopped'];
	const faults = ['', 'Use a supported Delta C-17 4.7.0 livery.', 'Stop and set the parking brake.', 'Select the level ramp and let the rear door open.', 'Choose Static Cargo on the Cargo tab.', 'Check both stations on the Cargo tab. This load needs an empty bay.', 'Unable to read the payload stations.', 'The load would exceed the aircraft weight limit.', 'Check apron slope and deck trim.', 'The aircraft moved during loading.', 'Loader unavailable. Check the C-17 installation.', 'Service timed out. Check both stations.', 'Payload unconfirmed. Check the Cargo tab before retrying.', 'Loader removed. Check the Cargo tab.', 'Ramp contact unconfirmed. Check the loader and try again on a level apron.', 'Select a supported cargo and Tunner combination.', 'Check the selected cargo mode.'];
	const prefix = 'L:RR_C17_TUNNER_';
	const amber = '#ffb531',
	  white = '#f0f3f5',
	  grey = '#b0bbc1',
	  mint = '#9ed8bd';
	const label = {
	  fontSize: 17,
	  letterSpacing: 1.5,
	  fontWeight: 600,
	  color: grey
	};
	const row = {
	  display: 'flex',
	  alignItems: 'center',
	  justifyContent: 'space-between'
	};
	const button = {
	  fontFamily: 'inherit',
	  fontSize: 20,
	  fontWeight: 600,
	  color: white,
	  border: '1px solid #697881',
	  borderRadius: 5,
	  background: '#343c42',
	  height: 56,
	  cursor: 'pointer',
	  padding: '0 18px'
	};
	const presets = [{
	  type: 'pallets',
	  count: 6,
	  lb: 14000
	}, {
	  type: 'pallets',
	  count: 12,
	  lb: 28000
	}, {
	  type: 'ISUs',
	  count: 6,
	  lb: 22000
	}, {
	  type: 'ISUs',
	  count: 12,
	  lb: 44000
	}, {
	  type: 'A-22s',
	  count: 22,
	  lb: 24000
	}];
	const fmt = lb => Math.round(lb).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
	const clamp = v => Math.max(0, Math.min(1, v));
	const smooth = v => clamp(v) ** 2 * (3 - 2 * clamp(v));
	function Plan(_ref) {
	  let {
	    isu,
	    drop,
	    full,
	    approach,
	    rearApproach,
	    first,
	    second,
	    forward,
	    aft,
	    gone,
	    bridge,
	    rearBridge,
	    show
	  } = _ref;
	  const scale = 10.5,
	    zero = 817,
	    center = 95;
	  // The tablet's global SVG text rule overrides presentation attributes.
	  const planLabel = {
	    fontSize: 14,
	    letterSpacing: 1.5,
	    fill: grey
	  };
	  // Project each truck from its own parking space using the same path as the controller.
	  const project = (rear, progress) => {
	    const dock = rear ? 36.8 : 21.5;
	    const distance = rear ? 24.2 : full ? 39.5 : 24;
	    const merge = rear ? 19.2 : full ? 29 : 19;
	    const offset = rear ? -4.25 : full ? 4.25 : 1.65;
	    const q = clamp(progress),
	      u = clamp(distance * q / merge);
	    const slope = -offset * 30 * u * u * (1 - u) * (1 - u) / merge;
	    const x = zero - (dock + distance * (1 - q)) * scale;
	    const y = center + offset * (1 - u * u * u * (10 + u * (-15 + 6 * u))) * scale;
	    const angle = Math.atan(slope) * 180 / Math.PI;
	    // Keep the labels horizontal and outside the turning decks.
	    const caption = rear ? Math.max(18, y - 30 - 43 * Math.abs(slope)) : Math.min(182, y + 39 + 46 * Math.abs(slope));
	    return {
	      x,
	      y,
	      dock,
	      caption,
	      extension: clamp(rear ? rearBridge : bridge),
	      pose: 'translate(' + x + ' ' + y + ') rotate(' + angle + ')'
	    };
	  };
	  const trucks = [project(false, approach)];
	  // SimVars can arrive one frame apart when switching to A-22s.
	  if (full || drop) trucks.push(project(true, rearApproach));
	  const data = Array.from({
	    length: drop ? 22 : full ? 12 : 6
	  }, (_, n) => {
	    const rear = n >= (drop ? 12 : 6),
	      i = n % (drop ? 12 : 6),
	      line = Math.floor(i / 2);
	    const slot = drop ? [9.032, 7.503, 5.999, 4.514, 2.981, 1.481, -.017, -1.481, -2.973, -4.508, -6.066][Math.floor(n / 2)] : isu ? (rear ? [1.543, -1.238, -3.998] : [9.808, 7.027, 4.268])[line] : (rear ? [1.331, -1.251, -3.859] : [8.979, 6.459, 3.914])[line];
	    const parked = rear ? aft : forward;
	    const start = drop ? (rear ? 3.8 : 4.75) - 1.9 * line : 6.075 - 2.43 * i;
	    const truck = trucks[rear ? 1 : 0];
	    const remaining = truck.dock + slot - start - (rear ? 41 * second : 33 * first);
	    const gap = remaining >= .8 ? remaining : Math.max(0, remaining + .8) ** 2 / 3.2;
	    const z = slot - gap;
	    const y = (i % 2 ? 1 : -1) * (drop ? .866355 : isu ? i % 2 ? 1.05 : .924 : 1.08) * scale;
	    const tx = zero + slot * scale,
	      ty = center + y;
	    const lateral = y * (drop ? (.69 + .176355 * smooth((z + 12.4) / 4.25)) / .866355 : smooth((z + 12.4) / 4.25));
	    const pose = parked ? 'translate(' + tx + ' ' + ty + ')' : truck.pose + ' translate(' + (truck.dock + z) * scale + ' ' + lateral + ')';
	    return {
	      n,
	      parked,
	      tx,
	      ty,
	      pose
	    };
	  });
	  return /*#__PURE__*/jsxRuntime.jsxs("svg", {
	    width: "976",
	    height: "190",
	    viewBox: "0 0 976 190",
	    style: {
	      display: 'block',
	      background: '#141b20'
	    },
	    children: [/*#__PURE__*/jsxRuntime.jsx("defs", {
	      children: /*#__PURE__*/jsxRuntime.jsx("pattern", {
	        id: "tunnerGrid",
	        width: "42",
	        height: "42",
	        patternUnits: "userSpaceOnUse",
	        children: /*#__PURE__*/jsxRuntime.jsx("path", {
	          d: "M0 42V0H42",
	          fill: "none",
	          stroke: "#202a31",
	          strokeWidth: "1.4"
	        })
	      })
	    }), /*#__PURE__*/jsxRuntime.jsx("rect", {
	      width: "976",
	      height: "190",
	      fill: "url(#tunnerGrid)"
	    }), /*#__PURE__*/jsxRuntime.jsx("path", {
	      d: "M470 50L622 75L724 48H975V142H724L622 115L470 140L465 133L553 95L465 57Z",
	      fill: "#2a353e",
	      stroke: "#46545f"
	    }), /*#__PURE__*/jsxRuntime.jsx("path", {
	      d: "M776 48L868 0H938L891 48M776 142L868 190H938L891 142",
	      fill: "#37454f"
	    }), /*#__PURE__*/jsxRuntime.jsx("path", {
	      d: "M673 76L721 66H952V124H721L673 114Z",
	      fill: "#1a242b",
	      stroke: "#8296a2"
	    }), /*#__PURE__*/jsxRuntime.jsx("path", {
	      d: "M12 95H953",
	      stroke: "#b79759",
	      strokeDasharray: "9 6"
	    }), full && [-1, 1].map(sign => /*#__PURE__*/jsxRuntime.jsx("rect", {
	      x: zero - 61 * scale - 84,
	      y: center + sign * 4.25 * scale - 25,
	      width: "168",
	      height: "50",
	      rx: "3",
	      fill: "none",
	      stroke: "#6b787d",
	      strokeDasharray: "5 5"
	    }, sign)), data.map(d => /*#__PURE__*/jsxRuntime.jsx("rect", {
	      x: d.tx - (drop ? 7 : 12),
	      y: d.ty - (drop ? 7 : 10),
	      width: drop ? 14 : 24,
	      height: drop ? 14 : 20,
	      rx: "1",
	      fill: "none",
	      stroke: "#84939d",
	      strokeDasharray: "3 3"
	    }, d.n)), !gone && trucks.map((truck, i) => /*#__PURE__*/jsxRuntime.jsxs("g", {
	      opacity: show ? 1 : .35,
	      children: [/*#__PURE__*/jsxRuntime.jsxs("g", {
	        "data-tunner": i + 1,
	        transform: truck.pose,
	        children: [/*#__PURE__*/jsxRuntime.jsx("rect", {
	          x: "-79",
	          y: "-20",
	          width: "158",
	          height: "40",
	          rx: "3",
	          fill: "#4f5f52",
	          stroke: "#bac9b6",
	          strokeWidth: "1.5"
	        }), Array.from({
	          length: 32
	        }, (_, j) => /*#__PURE__*/jsxRuntime.jsx("path", {
	          d: 'M' + (-76 + j * 4.85) + ' -16v32',
	          stroke: "#81907b",
	          strokeWidth: "2"
	        }, j)), /*#__PURE__*/jsxRuntime.jsx("rect", {
	          x: "49",
	          y: "-29",
	          width: "22",
	          height: "10",
	          rx: "2",
	          fill: "#91a492",
	          stroke: "#c0d0c1"
	        }), /*#__PURE__*/jsxRuntime.jsx("rect", {
	          x: "78",
	          y: "-14",
	          width: truck.extension * 8,
	          height: "28",
	          fill: "#baccba"
	        })]
	      }), /*#__PURE__*/jsxRuntime.jsx("text", {
	        x: truck.x,
	        y: truck.caption,
	        textAnchor: "middle",
	        style: _objectSpread(_objectSpread({}, planLabel), {}, {
	          fill: '#b5c5bc'
	        }),
	        children: i ? 'TUNNER 2' : 'TUNNER 1'
	      })]
	    }, i)), data.map(d => /*#__PURE__*/jsxRuntime.jsxs("g", {
	      "data-load": d.n,
	      transform: d.pose + (drop ? ' scale(.56 .67)' : ''),
	      opacity: show ? 1 : .23,
	      children: [/*#__PURE__*/jsxRuntime.jsx("rect", {
	        x: "-11.8",
	        y: "-9.7",
	        width: "23.6",
	        height: "19.4",
	        rx: isu ? 1 : 3,
	        fill: d.parked ? mint : amber,
	        stroke: "#131a21",
	        strokeWidth: "1.4"
	      }), /*#__PURE__*/jsxRuntime.jsx("path", {
	        d: drop ? 'M-9 0H9M0 -7V7M-6 -5H6V5H-6Z' : isu ? 'M-7 -7V7M-3 -7V7M1 -7V7M5 -7V7M9 -7V7' : 'M-9 -7L9 7M-9 7L9 -7M-6 -8V8M6 -8V8',
	        stroke: "#393b36",
	        strokeWidth: "1.2",
	        opacity: ".75"
	      })]
	    }, d.n)), /*#__PURE__*/jsxRuntime.jsx("text", {
	      style: planLabel,
	      x: "14",
	      y: "22",
	      children: "PLAN VIEW"
	    }), /*#__PURE__*/jsxRuntime.jsx("text", {
	      style: planLabel,
	      x: "674",
	      y: "32",
	      children: "RAMP"
	    }), /*#__PURE__*/jsxRuntime.jsx("text", {
	      style: planLabel,
	      x: "778",
	      y: "60",
	      children: "AFT"
	    }), /*#__PURE__*/jsxRuntime.jsx("text", {
	      style: planLabel,
	      x: "875",
	      y: "60",
	      children: "FWD"
	    })]
	  });
	}
	const Tunner = () => {
	  const [ready] = useSimVar(prefix + 'READY', 'number', 250);
	  const [phase] = useSimVar(prefix + 'PHASE', 'number', 100);
	  const [error] = useSimVar(prefix + 'ERROR', 'number', 100);
	  const [request, setRequest] = useSimVar(prefix + 'REQUEST', 'number', 100);
	  const [abort, setAbort] = useSimVar(prefix + 'ABORT', 'number', 100);
	  const [approach] = useSimVar(prefix + 'APPROACH', 'number', 65);
	  const [transfer] = useSimVar(prefix + 'TRANSFER', 'number', 65);
	  const [height] = useSimVar(prefix + 'DECK_M', 'number', 100);
	  const [inside] = useSimVar(prefix + 'LOADED', 'number', 100);
	  const [trim, setTrim] = useSimVar(prefix + 'TRIM_CM', 'number', 100);
	  const [onGround] = useSimVar('SIM ON GROUND', 'bool', 200);
	  const [brake] = useSimVar('BRAKE PARKING POSITION', 'bool', 200);
	  const [speed] = useSimVar('GROUND VELOCITY', 'meters per second', 200);
	  const [door, setDoor] = useSimVar('L:C17_CargoDoor_POS', 'enum', 100);
	  const [b4] = useSimVar('LIGHT BEACON:4', 'bool', 100);
	  const [b5] = useSimVar('LIGHT BEACON:5', 'bool', 100);
	  const [mode] = useSimVar('L:C17_PAYLOAD_MODE', 'BOOL', 200);
	  const [fwd] = useSimVar('PAYLOAD STATION WEIGHT:3', 'pounds', 200);
	  const [aft] = useSimVar('PAYLOAD STATION WEIGHT:4', 'pounds', 200);
	  const [gross] = useSimVar('TOTAL WEIGHT', 'pounds', 300);
	  const [cargo, setCargo] = useSimVar(prefix + 'CARGO', 'number', 75);
	  const [full, setFull] = useSimVar(prefix + 'FULL', 'number', 75);
	  const [latched] = useSimVar(prefix + 'ACTIVE_CARGO', 'number', 75);
	  const [dual] = useSimVar(prefix + 'ACTIVE_FULL', 'number', 75);
	  const [pass] = useSimVar(prefix + 'PASS', 'number', 75);
	  const [rear] = useSimVar(prefix + 'REAR_TRANSFER', 'number', 65);
	  const [bridge] = useSimVar(prefix + 'BRIDGE', 'number', 75);
	  const [rearApproach] = useSimVar(prefix + 'REAR_APPROACH', 'number', 65);
	  const [rearBridge] = useSimVar(prefix + 'REAR_BRIDGE', 'number', 75);
	  const [rearHeight] = useSimVar(prefix + 'REAR_DECK_M', 'number', 100);
	  const [independent] = useSimVar(prefix + 'INDEPENDENT_SUPPORTED', 'number', 250);
	  const [expanded] = useSimVar(prefix + 'ISU_SUPPORTED', 'number', 250);
	  const [airdrop] = useSimVar(prefix + 'A22_SUPPORTED', 'number', 250);
	  const busy = phase >= 1 && phase <= 8;
	  const empty = Math.abs(fwd) <= .1 && Math.abs(aft) <= .1;
	  const finished = phase === 9 && !empty;
	  const active = busy || finished;
	  const selected = active ? latched : cargo;
	  const two = !!(active ? dual : full);
	  const isu = selected === 1,
	    drop = selected === 2;
	  const index = drop ? 4 : (isu ? 2 : 0) + (two ? 1 : 0);
	  const item = presets[index];
	  const available = n => !!expanded && (presets[n].count === 6 || !!independent) && (n !== 4 || !!airdrop);
	  const supported = available(index);
	  const target = item.lb / (two ? 2 : 1);
	  const frontOK = Math.abs(fwd - target) < .5;
	  const rearOK = Math.abs(aft - (two ? target : 0)) < .5;
	  const done = finished && frontOK && rearOK;
	  const parked = !!onGround && !!brake && Math.abs(speed) <= .1;
	  const level = door === 50 && !!b4 && !b5;
	  const enough = gross > 100000 && gross + item.lb <= 585000;
	  const free = !busy && !request && !abort;
	  const correctMode = mode === (drop ? 1 : 0);
	  const enabled = !!ready && supported && parked && level && correctMode && empty && enough && free && (!drop || two);
	  const clearOfRamp = phase === 8 && approach === 0 && (!two || rearApproach === 0);
	  const percent = done ? 100 : busy ? Math.round(100 * (two ? (transfer + rear) / 2 : transfer)) : 0;
	  const status = !ready ? 'Service offline' : clearOfRamp ? 'Parked clear' : two && phase === 2 ? 'Calling both Tunners' : two && phase === 3 ? approach < 1 ? 'Tunner 1 approaching ramp' : rearApproach === 0 ? 'Checking ramp contact' : rearApproach < 1 ? 'Tunner 2 lining up behind Tunner 1' : 'Checking deck alignment' : two && phase === 4 ? rearBridge > 0 ? 'Connecting decks' : 'Matching deck heights' : two && phase === 7 ? 'Disconnecting and lowering decks' : two && phase === 8 ? rearApproach > 0 ? 'Tunner 2 backing clear' : 'Tunner 1 returning to park' : phase === 5 ? pass === 2 ? 'Feeding across front deck' : 'Loading forward bay' : busy ? stages[phase] : done ? 'Load complete' : phase === 10 ? 'Service stopped' : enabled ? 'Ready to load' : 'Prepare aircraft';
	  const advice = !ready ? 'Check that the C-17 build matches your simulator version.' : !supported ? 'This C-17 build does not support the selected load.' : clearOfRamp && two ? 'Both Tunners are parked side by side for 15 seconds. Cancel dismisses them now.' : clearOfRamp ? 'Parked for 15 seconds. Cancel dismisses the empty equipment now.' : busy ? 'Keep the parking brake set and the ramp level. You can leave this tab.' : done ? drop ? 'All 22 A-22s aboard. Use the C-17 Cargo tab for airdrop controls.' : 'Payload confirmed. The ramp is clear.' : phase === 10 && error === 4 ? 'On the Cargo tab, choose ' + (drop ? 'Airdrop Cargo.' : 'Static Cargo.') : phase === 10 && error && faults[error] ? faults[error] : !parked ? 'Park on a level apron and set the parking brake.' : !empty ? 'Cargo is already aboard. Empty both stations on the Cargo tab before loading.' : !correctMode ? 'On the Cargo tab, choose ' + (drop ? 'Airdrop Cargo.' : 'Static Cargo.') : !level ? 'Select Level ramp to prepare the rear door.' : !enough ? 'This load would exceed the aircraft weight limit.' : !independent ? 'Update the C-17 to use two independent trucks.' : two ? 'Leave 60 m clear behind the ramp and 10 m on each side of the centerline.' : 'Leave 40 m of clear pavement behind the ramp.';
	  const control = function (text, fn, ok, w) {
	    let style = arguments.length > 4 && arguments[4] !== undefined ? arguments[4] : {};
	    return /*#__PURE__*/jsxRuntime.jsx("button", {
	      type: "button",
	      disabled: !ok,
	      onClick: () => {
	        if (ok) fn();
	      },
	      style: _objectSpread(_objectSpread(_objectSpread({}, button), {}, {
	        width: w
	      }, style), {}, {
	        opacity: ok ? 1 : .45,
	        cursor: ok ? 'pointer' : 'default'
	      }),
	      children: text
	    });
	  };
	  const indicator = (title, pass, txt) => /*#__PURE__*/jsxRuntime.jsxs("div", {
	    style: {
	      width: 216
	    },
	    children: [/*#__PURE__*/jsxRuntime.jsx("div", {
	      style: label,
	      children: title
	    }), /*#__PURE__*/jsxRuntime.jsx("div", {
	      style: {
	        fontSize: 21,
	        color: pass ? mint : white,
	        fontWeight: 600,
	        marginTop: 3
	      },
	      children: txt
	    })]
	  });
	  const choose = n => {
	    if (!free || !empty || !available(n)) return;
	    setCargo(n === 4 ? 2 : n >= 2 ? 1 : 0);
	    setFull(n === 1 || n === 3 || n === 4 ? 1 : 0);
	  };
	  return /*#__PURE__*/jsxRuntime.jsxs("div", {
	    style: {
	      position: 'absolute',
	      top: 0,
	      left: 0,
	      width: 1040,
	      height: 755,
	      padding: '14px 32px',
	      boxSizing: 'border-box',
	      color: white,
	      background: '#22262a',
	      fontFamily: 'system-ui'
	    },
	    children: [/*#__PURE__*/jsxRuntime.jsxs("div", {
	      style: _objectSpread(_objectSpread({}, row), {}, {
	        height: 49
	      }),
	      children: [/*#__PURE__*/jsxRuntime.jsx("div", {
	        style: {
	          fontSize: 30,
	          fontWeight: 600
	        },
	        children: "Tunner 60K"
	      }), /*#__PURE__*/jsxRuntime.jsxs("span", {
	        style: {
	          fontSize: 18,
	          color: grey
	        },
	        children: [drop ? 'AIRDROP' : two ? 'FWD + AFT' : 'FORWARD', " \xA0 / \xA0 ", fmt(item.lb), " LB"]
	      })]
	    }), /*#__PURE__*/jsxRuntime.jsx("div", {
	      style: _objectSpread(_objectSpread({}, row), {}, {
	        marginBottom: 12
	      }),
	      children: presets.map((p, n) => {
	        const picked = index === n;
	        const ok = free && empty && available(n);
	        return /*#__PURE__*/jsxRuntime.jsxs("button", {
	          type: "button",
	          disabled: !ok,
	          "aria-pressed": picked,
	          onClick: () => choose(n),
	          style: _objectSpread(_objectSpread({}, button), {}, {
	            width: 188,
	            height: 82,
	            padding: 0,
	            textAlign: 'left',
	            paddingLeft: 14,
	            opacity: ok || picked ? 1 : .52,
	            border: picked ? '2px solid ' + amber : '1px solid #596670',
	            background: picked ? '#423a2a' : '#30383e',
	            cursor: ok ? 'pointer' : 'default'
	          }),
	          children: [/*#__PURE__*/jsxRuntime.jsxs("span", {
	            style: {
	              display: 'block',
	              fontSize: 21,
	              color: picked ? amber : white
	            },
	            children: [p.count, " ", p.type]
	          }), /*#__PURE__*/jsxRuntime.jsxs("span", {
	            style: {
	              display: 'block',
	              marginTop: 6,
	              fontSize: 15,
	              fontWeight: 500,
	              color: picked ? white : grey
	            },
	            children: [p.count === 6 ? '1 Tunner' : '2 Tunners', " \xB7 ", p.lb / 1000, "k lb"]
	          })]
	        }, n);
	      })
	    }), /*#__PURE__*/jsxRuntime.jsx(Plan, {
	      isu: isu,
	      drop: drop,
	      full: two,
	      approach: active ? approach : 0,
	      first: active ? transfer : 0,
	      rearApproach: active ? rearApproach : 0,
	      rearBridge: busy ? rearBridge : 0,
	      second: active ? rear : 0,
	      forward: active && frontOK && (!drop || rearOK),
	      aft: active && two && rearOK && frontOK,
	      gone: done,
	      bridge: busy ? bridge : 0,
	      show: active || empty
	    }), /*#__PURE__*/jsxRuntime.jsxs("div", {
	      style: _objectSpread(_objectSpread({}, row), {}, {
	        height: 74,
	        borderBottom: '1px solid #495159'
	      }),
	      children: [indicator('AIRCRAFT', parked, parked ? 'Parked' : 'Check brake'), indicator('REAR RAMP', level, level ? 'Level' : door === 100 ? 'Ground' : door === 50 ? 'Opening' : 'Closed'), indicator('CARGO BAY', done || empty, active ? inside + ' / ' + item.count + ' aboard' : empty ? 'Empty' : fmt(fwd + aft) + ' lb'), indicator(two ? 'DECKS 1 / 2' : 'DECK HEIGHT', busy, busy ? height.toFixed(2) + (two ? ' / ' + rearHeight.toFixed(2) : '') + ' m' : 'Standby')]
	    }), /*#__PURE__*/jsxRuntime.jsxs("div", {
	      style: _objectSpread(_objectSpread({}, row), {}, {
	        marginTop: 13
	      }),
	      children: [/*#__PURE__*/jsxRuntime.jsx("div", {
	        style: {
	          fontSize: 25,
	          color: done ? mint : amber,
	          fontWeight: 600
	        },
	        children: status
	      }), /*#__PURE__*/jsxRuntime.jsx("span", {
	        style: {
	          color: grey,
	          fontSize: 18
	        },
	        children: active ? percent + '% transferred' : drop ? 'Delta A-22 · Airdrop Cargo' : 'Static Cargo'
	      })]
	    }), /*#__PURE__*/jsxRuntime.jsx("div", {
	      style: {
	        marginTop: 8,
	        height: 5,
	        background: '#454d54'
	      },
	      children: /*#__PURE__*/jsxRuntime.jsx("div", {
	        style: {
	          height: 5,
	          width: percent + '%',
	          background: done ? mint : amber
	        }
	      })
	    }), /*#__PURE__*/jsxRuntime.jsx("div", {
	      style: {
	        fontSize: 19,
	        height: 55,
	        paddingTop: 11,
	        boxSizing: 'border-box'
	      },
	      children: advice
	    }), /*#__PURE__*/jsxRuntime.jsxs("div", {
	      style: row,
	      children: [control(level ? 'Ramp level' : 'Level ramp', () => setDoor(50), parked && free && !level && !!ready, 215), control('Load ' + item.count + ' ' + item.type, () => setRequest(1), enabled, 495, {
	        background: amber,
	        border: 0,
	        color: '#192126',
	        fontWeight: 700
	      }), control('Cancel', () => setAbort(1), !!ready && (busy || !!request) && !abort, 230, {
	        color: '#ffab9b'
	      })]
	    }), /*#__PURE__*/jsxRuntime.jsxs("div", {
	      style: _objectSpread(_objectSpread({}, row), {}, {
	        marginTop: 21,
	        paddingTop: 16,
	        borderTop: '1px solid #495159'
	      }),
	      children: [/*#__PURE__*/jsxRuntime.jsxs("div", {
	        style: {
	          display: 'flex',
	          alignItems: 'center'
	        },
	        children: [/*#__PURE__*/jsxRuntime.jsx("span", {
	          style: _objectSpread(_objectSpread({}, label), {}, {
	            marginRight: 16
	          }),
	          children: "DECK TRIM"
	        }), control('−', () => setTrim(trim - 2), free && !!ready && trim > -20, 58), /*#__PURE__*/jsxRuntime.jsxs("div", {
	          style: {
	            fontSize: 21,
	            width: 100,
	            textAlign: 'center'
	          },
	          children: [trim > 0 ? '+' : '', trim, " cm"]
	        }), control('+', () => setTrim(trim + 2), free && !!ready && trim < 20, 58)]
	      }), /*#__PURE__*/jsxRuntime.jsx("div", {
	        style: {
	          fontSize: 17,
	          color: grey
	        },
	        children: "Trim adjusts the next lift in 2 cm steps."
	      })]
	    })]
	  });
	};

	const C17EFB = () => {
	  return /*#__PURE__*/jsxRuntime.jsx(MemoryRouter, {
	    children: /*#__PURE__*/jsxRuntime.jsx(EfbPower, {
	      localVar: "C17_EFB_PWR",
	      children: /*#__PURE__*/jsxRuntime.jsx("g", {
	        children: /*#__PURE__*/jsxRuntime.jsxs("div", {
	          className: "EFBContainer",
	          children: [/*#__PURE__*/jsxRuntime.jsxs(Routes, {
	            children: [/*#__PURE__*/jsxRuntime.jsx(Route, {
	              path: "/",
	              element: /*#__PURE__*/jsxRuntime.jsx(Aircraft, {})
	            }), /*#__PURE__*/jsxRuntime.jsx(Route, {
	              path: "/Browser",
	              element: /*#__PURE__*/jsxRuntime.jsx(Browser, {})
	            }), /*#__PURE__*/jsxRuntime.jsx(Route, {
	              path: "/Cargo",
	              element: /*#__PURE__*/jsxRuntime.jsx(Cargo, {})
	            }), /*#__PURE__*/jsxRuntime.jsx(Route, {
	              path: "/Tunner",
	              element: /*#__PURE__*/jsxRuntime.jsx(Tunner, {})
	            }), /*#__PURE__*/jsxRuntime.jsx(Route, {
	              path: "/PDF",
	              element: /*#__PURE__*/jsxRuntime.jsx(MANUAL, {})
	            }), /*#__PURE__*/jsxRuntime.jsx(Route, {
	              path: "/Settings",
	              element: /*#__PURE__*/jsxRuntime.jsx(Settings, {})
	            })]
	          }), /*#__PURE__*/jsxRuntime.jsx(ButtonBar, {})]
	        })
	      })
	    })
	  });
	};
	render(/*#__PURE__*/jsxRuntime.jsx(C17EFB, {}));

})();
