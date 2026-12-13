import * as m from 'zigbee-herdsman-converters/lib/modernExtend';
import * as lumi from 'zigbee-herdsman-converters/lib/lumi';
import * as exposes from 'zigbee-herdsman-converters/lib/exposes';

const e = exposes.presets;
const ea = exposes.access;

const EFFECTS = {
    breathe: 1,
    color_switch: 2,
    color_fade: 3,
    blink: 4,
};

const aqaraCluster = m.deviceAddCustomCluster(
    'aqaraDownlightEffects',
    {
        name: 'aqaraDownlightEffects',
        ID: 0xFC0F,
        manufacturerCode: 0x115F,
        attributes: {},
        commands: {
            setScene: {
                name: 'setScene',
                ID: 0x0A,
                response: 0x0B,
                parameters: [
                    {name: 'scene', type: 0x43},
                ],
            },
        },
        commandsResponse: {
            setSceneResponse: {
                name: 'setSceneResponse',
                ID: 0x0B,
                parameters: [
                    {name: 'status', type: 0x20},
                ],
            },
        },
    },
);

const MAX_EFFECT_COLORS = 8;

const DEFAULT_COLORS = [
    '#FF0000',
    '#00FF00',
    '#0000FF',
];

function validateColors(value) {
    if (
        !Array.isArray(value) ||
        value.length < 1 ||
        value.length > MAX_EFFECT_COLORS
    ) {
        throw new Error(
            'Select between 1 and 8 colors'
        );
    }

    return value.map(color => {
        const hex = String(color).trim().toUpperCase();

        if (
            !/^#[0-9A-F]{6}$/.test(hex) ||
            hex === '#000000'
        ) {
            throw new Error(`Invalid color: ${hex}`);
        }

        return hex;
    });
}

function encodeColor(hex) {
    const rgb = [
        parseInt(hex.slice(1, 3), 16),
        parseInt(hex.slice(3, 5), 16),
        parseInt(hex.slice(5, 7), 16),
    ].map(v => {
        v /= 255;

        return v > 0.04045
            ? Math.pow((v + 0.055) / 1.055, 2.4)
            : v / 12.92;
    });

    const [r, g, b] = rgb;

    const X =
        r * 0.4124 +
        g * 0.3576 +
        b * 0.1805;

    const Y =
        r * 0.2126 +
        g * 0.7152 +
        b * 0.0722;

    const Z =
        r * 0.0193 +
        g * 0.1192 +
        b * 0.9505;

    const sum = X + Y + Z;

    const x = Math.round((X / sum) * 65535);
    const y = Math.round((Y / sum) * 65535);

    return [
        161, 4, 26,
        (x >> 8) & 255,
        x & 255,
        (y >> 8) & 255,
        y & 255,
    ];
}

const previousLightStates = new WeakMap();

const pendingLightRefresh = new WeakSet();

function captureLightState(state) {
    return {
        state: state?.state,
        brightness: state?.brightness,
        color_mode: state?.color_mode,
        color_temp: state?.color_temp,
        color: state?.color ? {...state.color} : undefined,
    };
}

async function restoreLightState(entity, meta) {

    const previous = previousLightStates.get(entity);

    // Si no hay efecto activo ni estado guardado,
    // no modificar la iluminación.
    if (
        !previous &&
        !Object.hasOwn(EFFECTS, meta.state?.effect)
    ) {
        return {
            state: {
                effect: 'stop_effect',
            },
        };
    }

    // Evitar encender una luz apagada si no tenemos
    // una instantánea válida.
    if (!previous && meta.state?.state === 'OFF') {
        return {
            state: {
                effect: 'stop_effect',
            },
        };
    }

    const saved = previous ?? {
        color_mode: 'color_temp',
        color_temp: 250,
    };

    const restored = {
        effect: 'stop_effect',
    };

    const params = {
        transtime: 0,
        optionsMask: 0,
        optionsOverride: 0,
    };

    // Restaurar color Hue / Saturation.
    const hue = saved.color?.hue ?? saved.color?.h;
    const saturation =
        saved.color?.saturation ?? saved.color?.s;

    if (
        saved.color_mode === 'hs' &&
        Number.isFinite(hue) &&
        Number.isFinite(saturation)
    ) {
        await entity.command(
            'lightingColorCtrl',
            'moveToHueAndSaturation',
            {
                hue: Math.round(hue * 254 / 360),
                saturation: Math.round(saturation * 254 / 100),
                ...params,
            },
            {},
        );

        restored.color_mode = 'hs';
        restored.color = saved.color;

    // Restaurar color X/Y.
    } else if (
        saved.color_mode !== 'color_temp' &&
        Number.isFinite(saved.color?.x) &&
        Number.isFinite(saved.color?.y)
    ) {
        await entity.command(
            'lightingColorCtrl',
            'moveToColor',
            {
                colorx: Math.round(saved.color.x * 65535),
                colory: Math.round(saved.color.y * 65535),
                ...params,
            },
            {},
        );

        restored.color_mode = 'xy';
        restored.color = saved.color;

    // Restaurar temperatura de color.
    } else {
        const colorTemp = Number.isFinite(saved.color_temp)
            ? Math.round(saved.color_temp)
            : 250;

        await entity.command(
            'lightingColorCtrl',
            'moveToColorTemp',
            {
                colortemp: colorTemp,
                ...params,
            },
            {},
        );

        restored.color_mode = 'color_temp';
        restored.color_temp = colorTemp;
    }

    // Restaurar intensidad original.
    if (
        Number.isFinite(saved.brightness) &&
        saved.brightness > 0
    ) {
        const brightness = Math.max(
            1,
            Math.min(254, Math.round(saved.brightness))
        );

        await entity.command(
            'genLevelCtrl',
            saved.state === 'OFF'
                ? 'moveToLevel'
                : 'moveToLevelWithOnOff',
            {
                level: brightness,
                ...params,
            },
            {},
        );

        restored.brightness = brightness;
    }

    // Restaurar encendido o apagado.
    if (saved.state === 'OFF') {
        await entity.command('genOnOff', 'off', {}, {});
        restored.state = 'OFF';
    } else if (saved.state === 'ON') {
        await entity.command('genOnOff', 'on', {}, {});
        restored.state = 'ON';
    }

    previousLightStates.delete(entity);

    return {
        state: restored,
    };
}

async function updateEffectSettings(entity, meta, changes) {

    const currentEffect = meta.state?.effect;

    const isEffectActive =
        Object.hasOwn(EFFECTS, currentEffect) &&
        meta.state?.state === 'ON';

    if (!isEffectActive) {
        return {
            state: changes,
        };
    }

    const effectConverter = rawEffectConverter;

    const result = await effectConverter.convertSet(
        entity,
        'effect',
        currentEffect,
        {
            ...meta,
            state: {
                ...meta.state,
                ...changes,
            },
        },
    );

    return {
        ...result,
        state: {
            ...result?.state,
            ...changes,
        },
    };
}

const aqaraEffects = {
    isModernExtend: true,

    exposes: [
        e.enum('effect', ea.STATE_SET, [
            'breathe',
            'color_switch',
            'color_fade',
            'blink',
            'stop_effect',
        ]).withDescription(
            'Native Aqara dynamic light effects'
        ),

        e.numeric('speed', ea.STATE_SET)
            .withProperty('effect_speed')
            .withLabel('Effect speed')
            .withValueMin(1)
            .withValueMax(100)
            .withValueStep(1)
            .withUnit('%')
            .withDescription(
                'Speed of native Aqara dynamic light effects'
            ),

        e.list(
            'gradient',
            ea.STATE_SET,
            e.text('hex', ea.STATE_SET)
                .withDescription('RGB HEX color')
        )
            .withLabel('Effect colors')
            .withLengthMin(1)
            .withLengthMax(MAX_EFFECT_COLORS)
            .withDescription(
                'Select the colors of the dynamic effect'
            ),
    ],

    fromZigbee: [
        {
            cluster: 'genOnOff',
            type: ['attributeReport', 'readResponse'],

            convert: (model, msg, publish, options, meta) => {

                const endpoint = msg.endpoint;

                if (msg.data.onOff === 0) {

                    const wasEffectActive =
                        Object.hasOwn(EFFECTS, meta.state?.effect) ||
                        previousLightStates.has(endpoint);

                    if (wasEffectActive) {
                        pendingLightRefresh.add(endpoint);
                    }

                    previousLightStates.delete(endpoint);

                    return {
                        effect: 'stop_effect',
                    };
                }

                if (
                    msg.data.onOff === 1 &&
                    pendingLightRefresh.has(endpoint)
                ) {

                    pendingLightRefresh.delete(endpoint);

                    void (async () => {

                        try {
                            await endpoint.read(
                                'lightingColorCtrl',
                                [
                                    'currentX',
                                    'currentY',
                                    'colorTemperature',
                                    'colorMode',
                                ]
                            );
                        } catch (error) {
                            console.warn(
                                '[AQARA T2] Color refresh failed:',
                                error
                            );
                        }

                        try {
                            await endpoint.read(
                                'genLevelCtrl',
                                ['currentLevel']
                            );
                        } catch (error) {
                            console.warn(
                                '[AQARA T2] Brightness refresh failed:',
                                error
                            );
                        }

                    })();
                }
            },
        },
    ],

    toZigbee: [
        {
            key: ['effect_speed'],

            convertSet: async (entity, key, value, meta) => {
                const speed = Number(value);

                if (
                    !Number.isInteger(speed) ||
                    speed < 1 ||
                    speed > 100
                ) {
                    throw new Error(
                        'Effect speed must be between 1 and 100'
                    );
                }

                return await updateEffectSettings(
                    entity,
                    meta,
                    {
                        effect_speed: speed,
                    },
                );
            },
        },

        {
            key: ['gradient'],

            convertSet: async (entity, key, value, meta) => {
                const colors = validateColors(value);

                return await updateEffectSettings(
                    entity,
                    meta,
                    {
                        gradient: colors,
                    },
                );
            },
        },

        {
            key: ['effect'],

            convertSet: async (entity, key, value, meta) => {

                if (value === 'stop_effect') {
                    return await restoreLightState(entity, meta);
                }

                if (typeof value !== 'string' || !Object.hasOwn(EFFECTS, value)) {
                    throw new Error('Unsupported effect');
                }
                const effectId = EFFECTS[value];

                const speed = Number(
                    meta.state.effect_speed ?? 50
                );

                if (
                    !Number.isInteger(speed) ||
                    speed < 1 ||
                    speed > 100
                ) {
                    throw new Error('Invalid effect speed');
                }

                const speedBytes = speed < 24
                    ? [speed]
                    : [24, speed];

                const colors = validateColors(
                    meta.state.gradient ?? DEFAULT_COLORS
                );

                const colorBytes = colors.flatMap(
                    hex => encodeColor(hex)
                );

                const scene = [
                    1, 0, 165,
                    0, 1,
                    7, effectId,
                    8, ...speedBytes,
                    19, colors.length,
                    20, 128 + colors.length,
                    ...colorBytes,
                ];

                const previous =
                    !previousLightStates.has(entity) &&
                    !Object.hasOwn(EFFECTS, meta.state?.effect)
                        ? captureLightState(meta.state)
                        : undefined;

                const response = await entity.command(
                    'aqaraDownlightEffects',
                    'setScene',
                    {scene},
                    {
                        manufacturerCode: 0x115F,
                        disableDefaultResponse: true,
                    },
                );

                if (response?.status !== 0) {
                    throw new Error(
                        `Aqara effect response: ${JSON.stringify(response)}`
                    );
                }

                if (previous) {
                    previousLightStates.set(entity, previous);
                }

                return {
                    state: {
                        effect: value,
                        effect_speed: speed,
                        gradient: colors,
                    },
                };
            },
        },
    ],
};

const aqaraLight = m.light({
    effect: false,
    colorTemp: {range: [111, 500]},
    color: {modes: ['xy', 'hs']},
    levelConfig: {
        features: [
            'on_transition_time',
            'off_transition_time',
        ],
    },
});

for (const expose of aqaraLight.exposes) {
    if (expose.type !== 'light') continue;

    const config = expose.features.find(
        (feature) => feature.property === 'level_config'
    );

    if (!config) continue;

    config
        .withLabel('Transition settings')
        .withDescription(
            'Configure internal ON/OFF transitions for direct Zigbee control'
        );

    for (const feature of config.features) {
        if (![
            'on_transition_time',
            'off_transition_time',
        ].includes(feature.property)) continue;

        // Remove unsupported factory presets.
        feature.presets = [];

        feature
            .withValueMin(0)
            .withValueMax(10)
            .withValueStep(0.1)
            .withUnit('s')
            .withPreset('Instant', 0, 'No transition')
            .withPreset('0.5 s', 0.5, 'Half a second')
            .withPreset('1 s', 1, 'One second')
            .withPreset('1.5 s', 1.5, 'One and a half seconds')
            .withPreset('3 s', 3, 'Three seconds')
            .withPreset('5 s', 5, 'Five seconds');

        feature.withDescription(
            feature.property === 'on_transition_time'
                ? 'Transition duration when turning the light on'
                : 'Transition duration when turning the light off'
        );
    }
}

// v0.12.5 - Home Assistant numeric transition aliases.
const TRANSITION_ATTRIBUTES = {
    on_transition_time: 'onTransitionTime',
    off_transition_time: 'offTransitionTime',
};

function transitionAliasValue(seconds) {
    // MQTT number entities must not receive the unsupported 'disabled'
    // sentinel or a value outside the supported UI range.
    return typeof seconds === 'number' &&
        Number.isFinite(seconds) &&
        seconds >= 0 &&
        seconds <= 10 &&
        Math.abs(seconds * 10 - Math.round(seconds * 10)) <= 0.000001
        ? Math.round(seconds * 10) / 10
        : null;
}

function transitionAliases(config) {
    const state = {};
    for (const property of Object.keys(TRANSITION_ATTRIBUTES)) {
        if (Object.hasOwn(config, property)) {
            state[property] = transitionAliasValue(config[property]);
        }
    }
    return state;
}

// Prevent unsupported transition values.
aqaraLight.toZigbee = aqaraLight.toZigbee.map(
    (converter) => {
        if (!converter.key.includes('level_config')) {
            return converter;
        }

        return {
            ...converter,

            convertSet: async (entity, key, value, meta) => {
                const input = typeof value === 'string'
                    ? JSON.parse(value)
                    : value;

                const safe = {};

                for (const property of [
                    'on_transition_time',
                    'off_transition_time',
                ]) {
                    if (input[property] === undefined) continue;

                    const seconds = input[property];

                    if (
                        typeof seconds !== 'number' ||
                        !Number.isFinite(seconds) ||
                        seconds < 0 ||
                        seconds > 10 ||
                        Math.abs(
                            seconds * 10 - Math.round(seconds * 10)
                        ) > 0.000001
                    ) {
                        throw new Error(
                            `${property} must be between 0 and 10 seconds, in steps of 0.1`
                        );
                    }

                    safe[property] = Math.round(seconds * 10) / 10;
                }

                if (Object.keys(safe).length === 0) {
                    throw new Error('No supported transition settings');
                }

                // Write the validated transition settings.
                await converter.convertSet(
                    entity, key, safe, meta
                );

                // Read back the actual values from the device.
                const actual = await entity.read(
                    'genLevelCtrl',
                    [
                        'onTransitionTime',
                        'offTransitionTime',
                    ]
                );

                const confirmed = {};

                if (typeof actual.onTransitionTime === 'number') {
                    confirmed.on_transition_time =
                        actual.onTransitionTime === 65535
                            ? 'disabled'
                            : actual.onTransitionTime / 10;
                }

                if (typeof actual.offTransitionTime === 'number') {
                    confirmed.off_transition_time =
                        actual.offTransitionTime === 65535
                            ? 'disabled'
                            : actual.offTransitionTime / 10;
                }

                // Verify that the device accepted the requested values.
                for (const property of Object.keys(safe)) {
                    if (confirmed[property] !== safe[property]) {
                        throw new Error(
                            `Transition verification failed: ${property}. ` +
                            `Requested: ${safe[property]}, ` +
                            `Actual: ${confirmed[property]}`
                        );
                    }
                }

                return {
                    state: {
                        level_config: confirmed,
                        ...transitionAliases(confirmed),
                    },
                };
            },

            convertGet: async (entity, key, meta) => {
                await entity.read(
                    'genLevelCtrl',
                    [
                        'onTransitionTime',
                        'offTransitionTime',
                    ]
                );
            },
        };
    }
);

// Expose the same two device attributes as standalone MQTT numbers.
// Keep level_config as the single validated write/read implementation.
const aqaraTransitionNumbers = {
    isModernExtend: true,

    exposes: Object.keys(TRANSITION_ATTRIBUTES).map(property =>
        e.numeric(property, ea.ALL)
            .withLabel(property === 'on_transition_time'
                ? 'ON transition time'
                : 'OFF transition time')
            .withDescription('Internal transition duration for direct Zigbee control')
            .withValueMin(0)
            .withValueMax(10)
            .withValueStep(0.1)
            .withUnit('s')
            .withCategory('config')
    ),

    fromZigbee: [{
        cluster: 'genLevelCtrl',
        type: ['attributeReport', 'readResponse'],

        convert: (model, msg) => {
            if (msg.endpoint.ID !== 1) return;

            const config = {};
            for (const [property, attribute] of Object.entries(TRANSITION_ATTRIBUTES)) {
                if (typeof msg.data[attribute] === 'number') {
                    config[property] = msg.data[attribute] === 65535
                        ? 'disabled'
                        : msg.data[attribute] / 10;
                }
            }

            return transitionAliases(config);
        },
    }],

    toZigbee: [{
        key: Object.keys(TRANSITION_ATTRIBUTES),

        convertSet: async (entity, key, value, meta) => {
            if (!meta.device || typeof entity.read !== 'function' ||
                entity.ID !== 1) {
                throw new Error('Transition settings require an individual device endpoint');
            }

            // HA may send a numeric string on the per-property MQTT topic.
            const seconds = typeof value === 'string' &&
                /^\d+(?:\.\d+)?$/.test(value.trim())
                ? Number(value)
                : value;

            const converter = aqaraLight.toZigbee.find(
                item => item.key.includes('level_config')
            );

            return await converter.convertSet(
                entity, 'level_config', {[key]: seconds}, meta
            );
        },

        convertGet: async (entity, key, meta) => {
            if (!meta.device || typeof entity.read !== 'function' ||
                entity.ID !== 1) {
                throw new Error('Transition settings require an individual device endpoint');
            }

            const converter = aqaraLight.toZigbee.find(
                item => item.key.includes('level_config')
            );

            await converter.convertGet(entity, 'level_config', meta);
        },
    }],

    // One initial read when a new device is configured, no periodic polling.
    configure: [async (device) => {
        try {
            await device.getEndpoint(1).read(
                'genLevelCtrl', Object.values(TRANSITION_ATTRIBUTES)
            );
        } catch (error) {
            console.warn('[AQARA T2] Initial transition read failed:', error);
        }
    }],
};

const MANUAL_LIGHT_KEYS = new Set([
    'brightness',
    'brightness_percent',
    'color',
    'color_temp',
    'color_temp_percent',
]);

aqaraLight.toZigbee = aqaraLight.toZigbee.map(converter => {

    if (
        !converter.convertSet ||
        !converter.key.some(key => MANUAL_LIGHT_KEYS.has(key))
    ) {
        return converter;
    }

    return {
        ...converter,

        convertSet: async (entity, key, value, meta) => {

            const result = await converter.convertSet(
                entity,
                key,
                value,
                meta,
            );

            if (MANUAL_LIGHT_KEYS.has(key)) {
                previousLightStates.delete(entity);
                return {
                    ...result,
                    state: {
                        ...result?.state,
                        effect: 'stop_effect',
                    },
                };
            }

            return result;
        },
    };
});

const SCENE_STORAGE_KEY = 'aqaraCustomScenes';

function getCustomScenes(endpoint) {
    return endpoint?.meta?.[SCENE_STORAGE_KEY] ?? [];
}

function validateSceneName(value) {

    const name = String(value).trim();

    if (name.toLowerCase() === 'none') {
        throw new Error(
            '"none" is reserved for inactive scenes'
        );
    }

    if (name.length < 1 || name.length > 60) {
        throw new Error(
            'Scene name must contain between 1 and 60 characters'
        );
    }

    return name;
}

function captureScene(state) {

    const effectActive =
        Object.hasOwn(EFFECTS, state?.effect) &&
        state?.state === 'ON';

    const lighting = captureLightState(state);

    if (effectActive) {

        lighting.effect = state.effect;
        lighting.effect_speed = Number(
            state.effect_speed ?? 50
        );

        lighting.gradient = validateColors(
            state.gradient ?? DEFAULT_COLORS
        );

    } else {

        lighting.effect = 'stop_effect';

    }

    return JSON.parse(JSON.stringify(lighting));
}

async function saveCustomScenes(endpoint, scenes, meta) {

    const previous = endpoint.meta[SCENE_STORAGE_KEY];

    endpoint.meta[SCENE_STORAGE_KEY] = scenes;

    try {
        await endpoint.save();
    } catch (error) {
        endpoint.meta[SCENE_STORAGE_KEY] = previous;
        throw error;
    }

    meta.deviceExposesChanged();
}

const customScenes = {

    isModernExtend: true,

    exposes: [

        (device, options) => {

            const endpoint = device?.getEndpoint?.(1);
            const scenes = getCustomScenes(endpoint);
            const names = scenes.map(scene => scene.name);

            const features = [];

            // 1. Activate saved scenes

            if (names.length > 0) {

                features.push(
                    e.enum('scene', ea.STATE_SET, ['none', ...names])
                        .withProperty('custom_scene_activate')
                        .withLabel('Scenes')
                        .withDescription(
                            'Activate a saved lighting configuration'
                        )
                );
            }

            // 2. Create new scene

            features.push(
                e.composite(
                    'name',
                    'custom_scene_create',
                    ea.SET
                )
                    .withLabel('Create scene')
                    .withDescription(
                        'Save the current lighting configuration'
                    )
                    .withFeature(
                        e.text('scene_name', ea.SET)
                            .withLabel('Scene name')
                    )
            );

            // 3. Manage existing scenes

            if (names.length > 0) {

                features.push(
                    e.composite(
                        'settings',
                        'custom_scene_manage',
                        ea.SET
                    )
                        .withLabel('Manage scenes')
                        .withDescription(
                            'Overwrite, rename or delete saved scenes'
                        )
                        .withFeature(
                            e.enum(
                                'target_scene',
                                ea.SET,
                                names
                            ).withLabel('Scene')
                        )
                        .withFeature(
                            e.enum(
                                'operation',
                                ea.SET,
                                [
                                    'overwrite',
                                    'rename',
                                    'delete',
                                ]
                            ).withLabel('Operation')
                        )
                        .withFeature(
                            e.text('new_name', ea.SET)
                                .withLabel('New name')
                                .withDescription(
                                    'Only required when renaming a scene'
                                )
                        )
                );
            }

            return features;
        },
    ],

    toZigbee: [

        // CREATE SCENE

        {
            key: ['custom_scene_create'],

            convertSet: async (entity, key, value, meta) => {

                const endpoint = meta.device?.getEndpoint(1);

                if (!endpoint) {
                    throw new Error(
                        'Custom scenes require an individual device'
                    );
                }

                if (typeof value?.scene_name !== 'string') {
                    throw new Error('Enter a scene name');
                }

                const name = validateSceneName(
                    value.scene_name
                );

                const scenes = getCustomScenes(endpoint);

                const alreadyExists = scenes.some(
                    scene =>
                        scene.name.toLowerCase() ===
                        name.toLowerCase()
                );

                if (alreadyExists) {
                    throw new Error(
                        `Scene "${name}" already exists`
                    );
                }

                const now = new Date().toISOString();

                const newScene = {
                    name: name,
                    created_at: now,
                    updated_at: now,
                    settings: captureScene(meta.state),
                };

                await saveCustomScenes(
                    endpoint,
                    [...scenes, newScene],
                    meta
                );

                return {
                    state: {
                        custom_scene_status:
                            `Created: ${name}`,
                    },
                };
            },
        },

        // ACTIVATE SCENE

        {
            key: ['custom_scene_activate'],

            convertSet: async (entity, key, value, meta) => {

                if (value === 'none') {
                    return {
                        state: {
                            custom_scene_activate: 'none',
                        },
                    };
                }

                const endpoint = meta.device?.getEndpoint(1);

                if (!endpoint) {
                    throw new Error(
                        'Custom scenes require an individual device'
                    );
                }

                const scenes = getCustomScenes(endpoint);

                const scene = scenes.find(
                    item => item.name === value
                );

                if (!scene) {
                    throw new Error(
                        `Scene "${value}" not found`
                    );
                }

                const saved = JSON.parse(
                    JSON.stringify(scene.settings)
                );

                if (!['ON', 'OFF'].includes(saved.state)) {
                    throw new Error(
                        'Scene has no valid power state'
                    );
                }

                const hasEffect =
                    saved.state === 'ON' &&
                    Object.hasOwn(EFFECTS, saved.effect);

                let speed;
                let colors;

                if (hasEffect) {

                    speed = Number(
                        saved.effect_speed ?? 50
                    );

                    if (
                        !Number.isInteger(speed) ||
                        speed < 1 ||
                        speed > 100
                    ) {
                        throw new Error(
                            'Invalid saved effect speed'
                        );
                    }

                    colors = validateColors(
                        saved.gradient ?? DEFAULT_COLORS
                    );
                }

                // Reuse the validated v0.8 restoration logic

                pendingLightRefresh.delete(endpoint);

                previousLightStates.set(
                    endpoint,
                    saved
                );

                const restored = await restoreLightState(
                    endpoint,
                    meta
                );

                let finalState = {
                    ...restored?.state,
                };

                pendingLightRefresh.delete(endpoint);

                // Restore native dynamic effects if required

                if (hasEffect) {

                    const effectConverter = rawEffectConverter;

                    const result =
                        await effectConverter.convertSet(
                            endpoint,
                            'effect',
                            saved.effect,
                            {
                                ...meta,
                                state: {
                                    ...meta.state,
                                    ...finalState,
                                    state: 'ON',
                                    effect: 'stop_effect',
                                    effect_speed: speed,
                                    gradient: colors,
                                },
                            }
                        );

                    finalState = {
                        ...finalState,
                        ...result?.state,
                    };
                }

                return {
                    state: {
                        ...finalState,
                        custom_scene_activate: scene.name,
                        custom_scene_status:
                            `Activated: ${scene.name}`,
                    },
                };
            },
        },

        // MANAGE SCENES

        {
            key: ['custom_scene_manage'],

            convertSet: async (entity, key, value, meta) => {

                const endpoint = meta.device?.getEndpoint(1);

                if (!endpoint) {
                    throw new Error(
                        'Custom scenes require an individual device'
                    );
                }

                const name = value?.target_scene;
                const operation = value?.operation;

                const scenes = getCustomScenes(endpoint);

                const existing = scenes.find(
                    scene => scene.name === name
                );

                if (!existing) {
                    throw new Error(
                        'Select an existing scene'
                    );
                }

                let updatedScenes;
                let status;

                switch (operation) {

                    // OVERWRITE

                    case 'overwrite':

                        updatedScenes = scenes.map(scene => {

                            if (scene.name !== name) {
                                return scene;
                            }

                            return {
                                ...scene,
                                updated_at:
                                    new Date().toISOString(),
                                settings:
                                    captureScene(meta.state),
                            };
                        });

                        status = `Updated: ${name}`;

                        break;

                    // RENAME

                    case 'rename': {

                        if (
                            typeof value?.new_name !== 'string'
                        ) {
                            throw new Error(
                                'Enter a new scene name'
                            );
                        }

                        const newName = validateSceneName(
                            value.new_name
                        );

                        const alreadyExists = scenes.some(
                            scene =>
                                scene.name !== name &&
                                scene.name.toLowerCase() ===
                                    newName.toLowerCase()
                        );

                        if (alreadyExists) {
                            throw new Error(
                                `Scene "${newName}" already exists`
                            );
                        }

                        updatedScenes = scenes.map(scene => {

                            if (scene.name !== name) {
                                return scene;
                            }

                            return {
                                ...scene,
                                name: newName,
                                updated_at:
                                    new Date().toISOString(),
                            };
                        });

                        status = `Renamed: ${newName}`;

                        break;
                    }

                    // DELETE

                    case 'delete':

                        updatedScenes = scenes.filter(
                            scene => scene.name !== name
                        );

                        status = `Deleted: ${name}`;

                        break;

                    default:

                        throw new Error(
                            'Select a valid scene operation'
                        );
                }

                await saveCustomScenes(
                    endpoint,
                    updatedScenes,
                    meta
                );

                let activeScene =
                    meta.state?.custom_scene_activate ?? 'none';

                if (activeScene === name) {

                    if (operation === 'rename') {
                        activeScene = validateSceneName(
                            value.new_name
                        );
                    }

                    if (operation === 'delete') {
                        activeScene = 'none';
                    }
                }

                return {
                    state: {
                        custom_scene_activate: activeScene,
                        custom_scene_status: status,
                    },
                };
            },
        },
    ],
};

function addSceneInvalidation(extension, keys) {

    extension.toZigbee = extension.toZigbee.map(converter => {

        if (
            !converter.convertSet ||
            !converter.key.some(key => keys.has(key))
        ) {
            return converter;
        }

        return {
            ...converter,

            convertSet: async (entity, key, value, meta) => {

                const result = await converter.convertSet(
                    entity,
                    key,
                    value,
                    meta,
                );

                if (keys.has(key)) {
                    return {
                        ...result,
                        state: {
                            ...result?.state,
                            custom_scene_activate: 'none',
                        },
                    };
                }

                return result;
            },
        };
    });
}

const SCENE_LIGHT_KEYS = new Set([
    'state',
    'brightness',
    'brightness_percent',
    'color',
    'color_temp',
    'color_temp_percent',
]);

const SCENE_EFFECT_KEYS = new Set([
    'effect',
    'effect_speed',
    'gradient',
]);

addSceneInvalidation(aqaraLight, SCENE_LIGHT_KEYS);
addSceneInvalidation(aqaraEffects, SCENE_EFFECT_KEYS);

aqaraEffects.fromZigbee.push({
    cluster: 'genOnOff',
    type: ['attributeReport'],

    convert: (model, msg, publish, options, meta) => {

        const activeScene =
            meta.state?.custom_scene_activate;

        if (!activeScene || activeScene === 'none') {
            return;
        }

        if (
            msg.data.onOff !== 0 &&
            msg.data.onOff !== 1
        ) {
            return;
        }

        const actualState =
            msg.data.onOff === 1 ? 'ON' : 'OFF';

        const scene = getCustomScenes(msg.endpoint)
            .find(item => item.name === activeScene);

        if (
            !scene ||
            scene.settings.state !== actualState
        ) {
            return {
                custom_scene_activate: 'none',
            };
        }
    },
});


// v0.12.9-rc.1 — serialize custom writes per individual endpoint.
// This queue intentionally does not intercept physical bindings or native light commands.
const customWriteQueues = new WeakMap();
const acceptedGradients = new WeakMap();
const acceptedSpeeds = new WeakMap();
const commandAcks = new WeakMap();
const MAX_PENDING_CUSTOM_WRITES = 32;
const MAX_ACK_HISTORY = 6;

function customEndpoint(entity, meta) {
    const endpoint = meta.device?.getEndpoint?.(1);
    return endpoint && entity?.ID === 1 && typeof entity.read === 'function' ? endpoint : undefined;
}

function enqueueCustomWrite(endpoint, task) {
    let queue = customWriteQueues.get(endpoint);
    if (!queue) {
        queue = {tail: Promise.resolve(), pending: 0};
        customWriteQueues.set(endpoint, queue);
    }
    if (queue.pending >= MAX_PENDING_CUSTOM_WRITES) {
        throw new Error('Too many pending Aqara custom operations');
    }
    queue.pending++;
    const result = queue.tail.then(task);
    queue.tail = result.then(() => undefined, () => undefined);
    return result.finally(() => { queue.pending--; });
}

function rememberGradient(endpoint, result) {
    if (Array.isArray(result?.state?.gradient)) {
        acceptedGradients.set(endpoint, [...result.state.gradient]);
    }
    if (Number.isInteger(result?.state?.effect_speed)) {
        acceptedSpeeds.set(endpoint, result.state.effect_speed);
    }
    return result;
}

// Effect configuration can change while a request waits in the queue. Unlike
// ON/OFF or the currently running effect, these settings cannot be changed by
// the physical pulsator. Use the most recently accepted settings for this device.
function withCurrentEffectSettings(endpoint, meta) {
    const state = {...meta.state};
    if (acceptedGradients.has(endpoint)) state.gradient = [...acceptedGradients.get(endpoint)];
    if (acceptedSpeeds.has(endpoint)) state.effect_speed = acceptedSpeeds.get(endpoint);
    return {...meta, state};
}

// Capture existing, already validated handlers before wrapping them. Internal calls
// (scene activation / effect settings) use the raw handler to avoid nested locks.
const rawEffectConverter = aqaraEffects.toZigbee.find(c => c.key.includes('effect'));
const rawGradientConverter = aqaraEffects.toZigbee.find(c => c.key.includes('gradient'));
const rawLevelConverter = aqaraLight.toZigbee.find(c => c.key.includes('level_config'));
const rawSceneConverters = new Map(customScenes.toZigbee.flatMap(c => c.key.map(k => [k, c])));

function serializeCustomConverters(extension, predicate) {
    extension.toZigbee = extension.toZigbee.map(converter => {
        if (!converter.convertSet || !predicate(converter)) return converter;
        return {
            ...converter,
            convertSet: async (entity, key, value, meta) => {
                const endpoint = customEndpoint(entity, meta);
                if (!endpoint) return converter.convertSet(entity, key, value, meta);
                return enqueueCustomWrite(endpoint, async () =>
                    rememberGradient(endpoint, await converter.convertSet(entity, key, value, withCurrentEffectSettings(endpoint, meta))));
            },
        };
    });
}
serializeCustomConverters(customScenes, () => true);
serializeCustomConverters(aqaraEffects, () => true);
serializeCustomConverters(aqaraLight, c => c.key.includes('level_config'));
// The standalone transition-number aliases already delegate to level_config.

class AqaraCommandError extends Error {
    constructor(code) { super(code); this.code = code; }
}
function requireCommand(test, code = 'invalid') {
    if (!test) throw new AqaraCommandError(code);
}
function commandName(value) {
    requireCommand(typeof value === 'string');
    return validateSceneName(value);
}
function validTransition(v) {
    return typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 10 &&
        Math.abs(v * 10 - Math.round(v * 10)) < 1e-6;
}
function commandHistory(endpoint) {
    let history = commandAcks.get(endpoint);
    if (!history) { history = new Map(); commandAcks.set(endpoint, history); }
    return history;
}
function ackState(history) {
    return [...history].map(([id, status]) => `${id}:${status}`).join('|');
}
function recordAck(history, id, status) {
    history.set(id, status);
    while (history.size > MAX_ACK_HISTORY) history.delete(history.keys().next().value);
    return ackState(history);
}

async function runRestrictedCommand(endpoint, command, meta) {
    const [, op, ...args] = command;
    const call = (converter, key, value) => converter.convertSet(endpoint, key, value, {
        ...meta, message: {[key]: value},
    });
    if (op === 'create') {
        requireCommand(args.length === 1);
        return call(rawSceneConverters.get('custom_scene_create'), 'custom_scene_create',
            {scene_name: commandName(args[0])});
    }
    if (['overwrite', 'delete', 'rename'].includes(op)) {
        requireCommand(args.length === (op === 'rename' ? 2 : 1));
        const value = {target_scene: commandName(args[0]), operation: op};
        if (op === 'rename') value.new_name = commandName(args[1]);
        return call(rawSceneConverters.get('custom_scene_manage'), 'custom_scene_manage', value);
    }
    if (op === 'gradient') {
        requireCommand(args.length === 2);
        const colors = validateColors(args[0]);
        const expected = args[1] === null ? null : validateColors(args[1]);
        const actual = acceptedGradients.get(endpoint) ?? meta.state?.gradient ?? null;
        if (expected !== null) {
            requireCommand(Array.isArray(actual) && JSON.stringify(expected) === JSON.stringify(actual), 'conflict');
        } else {
            requireCommand(actual === null, 'conflict');
        }
        return call(rawGradientConverter, 'gradient', colors);
    }
    if (op === 'transitions') {
        requireCommand(args.length === 4 && args.every(validTransition));
        const [on, off, expectedOn, expectedOff] = args;
        const actual = await endpoint.read('genLevelCtrl', ['onTransitionTime', 'offTransitionTime']);
        requireCommand(actual.onTransitionTime === Math.round(expectedOn * 10) &&
            actual.offTransitionTime === Math.round(expectedOff * 10), 'conflict');
        return call(rawLevelConverter, 'level_config', {on_transition_time: on, off_transition_time: off});
    }
    throw new AqaraCommandError('invalid');
}

// No arbitrary MQTT topics, raw Zigbee commands, or generic service dispatch.
// HA sends a text value to the fixed device topic. The acknowledgement contains
// the request ID and result; it is not an optimistic echo of the incoming command.
const aqaraRestrictedCommands = {
    isModernExtend: true,
    toZigbee: [{
        key: ['aqara_command'],
        convertSet: async (entity, key, value, meta) => {
            const endpoint = customEndpoint(entity, meta);
            requireCommand(endpoint);
            requireCommand(typeof value === 'string' && value.length <= 255);
            let command;
            try { command = JSON.parse(value); } catch { throw new AqaraCommandError('invalid'); }
            requireCommand(Array.isArray(command) && command.length >= 2 &&
                typeof command[0] === 'string' && /^[a-f0-9]{24}$/.test(command[0]));
            const id = command[0];
            return enqueueCustomWrite(endpoint, async () => {
                const history = commandHistory(endpoint);
                if (history.has(id)) return {state: {aqara_command_ack: ackState(history)}};
                let result = {}, status = 'ok';
                try {
                    result = rememberGradient(endpoint, await runRestrictedCommand(endpoint, command, withCurrentEffectSettings(endpoint, meta)));
                } catch (error) {
                    status = error instanceof AqaraCommandError ? error.code : 'error';
                    console.warn('[AQARA T2] Restricted command failed:', status, error?.message);
                }
                const state = {...result?.state, aqara_command_ack: recordAck(history, id, status)};
                // Publish within the queue when available to preserve order. Otherwise
                // use the ordinary Zigbee2MQTT state result (optimistic must be enabled).
                if (typeof meta.publish === 'function') {
                    await meta.publish(state);
                    return {};
                }
                return {state};
            });
        },
    }],
};

export default {
    zigbeeModel: ['lumi.models.4447_6213'],
    model: 'LS-L08D',
    vendor: 'Aqara',
    description: 'LED downlight T2 RGB CCT',
    whiteLabel: [
        {vendor: 'Aqara', model: 'LS-L08E'},
    ],
    extend: [
        aqaraCluster,
        m.identify(),
        aqaraLight,
        lumi.lumiModernExtend.lumiZigbeeOTA(),
        aqaraEffects,
        customScenes,
        aqaraTransitionNumbers,
        aqaraRestrictedCommands,
    ],
};