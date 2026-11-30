// @ts-check

/**
 * @typedef {{subcommand?: false, flags?: undefined|null, boolFlag?: false, required?: boolean, parseValue?: (value: string, index: number, args: string[])=>any, aliases?: string[], shortAliases?: string[]}} NormalFlag
 */

/**
 * @typedef {{subcommand?: false, flags?: undefined|null, boolFlag: true, required?: boolean, parseValue?: undefined|null, aliases?: string[], shortAliases?: string[]}} BoolFlag
 */

/**
 * @typedef {{subcommand: true, flags: FlagConfig, boolFlag?: false, required?: false, parseValue?: (value: string, index: number, args: string[])=>any, aliases?: string[], shortAliases?: string[]}} SubcommandFlag
 */

/**
 * @typedef {Record<string, NormalFlag | BoolFlag | SubcommandFlag>} FlagConfig
 */

/**
 * @template {FlagConfig} TConfig
 * @typedef {{[K in keyof TConfig]?: {value?: TConfig[K]["boolFlag"] extends true ? boolean : (TConfig[K]["parseValue"] extends (...args: any) => any ? ReturnType<TConfig[K]["parseValue"]> : string), flags?: TConfig[K]["subcommand"] extends true ? (TConfig[K]["flags"] extends FlagConfig ? Flags<TConfig[K]["flags"]> : undefined) : undefined}}} Flags
 */

/**
 * @typedef {{
 *   value?: any,
 *   flags?: _Flags
 * }} _Flag
 *
 * @typedef {Record<string, _Flag | undefined>} _Flags
 */

/**
 * @template {FlagConfig} TConfig
 * @overload
 * @param {TConfig} config
 * @param {string[]} args
 * @param {boolean} [fromSubcommand]
 * @param {{shiftedArgs: number}} [upCtx]
 * @returns {Flags<TConfig>}
 */

/**
 * @param {FlagConfig} config
 * @param {string[]} args
 * @param {boolean} [fromSubcommand]
 * @param {{shiftedArgs: number}} [upCtx]
 * @returns {_Flags}
 */
export function parseFlags(config, args, fromSubcommand = false, upCtx = {shiftedArgs: 0}){
    let i = 0;

    /** @type {string[]} */
    const flagNames = Object.keys(config);
    const subcommandFlagNames = flagNames.filter(flagName=>config[flagName].subcommand);
    const nonSubcommandFlagNames = flagNames.filter(flagName=>!config[flagName].subcommand);
    const requiredFlagNames = flagNames.filter(flagName=>config[flagName].required);

    let result = /** @type {_Flags} */ (Object.fromEntries(
        flagNames.map(flagName=>[flagName, undefined]),
    ));

    while(i < args.length){
        let valid = false;
        const arg = args[i];
        if(arg.startsWith("--")){
            const inputFlagName = arg.substring(2);
            for (const expectedFlagName of nonSubcommandFlagNames) {
                const flagInfo = config[expectedFlagName];
                if(inputFlagName.startsWith(`${String(expectedFlagName)}=`) || flagInfo.aliases?.some(alias=>inputFlagName.startsWith(`${alias}=`))){
                    valid = true;
                    if(flagInfo.boolFlag){
                        result[expectedFlagName] = {
                            value: true,
                        };
                        break;
                    }
                    const rawValue = inputFlagName.substring(String(expectedFlagName).length + 1);
                    if(typeof flagInfo.parseValue === "function"){
                        result[expectedFlagName] = {
                            value: flagInfo.parseValue(rawValue, i, args),
                        };
                        break;
                    }
                    result[expectedFlagName] = {
                        value: rawValue,
                    };
                    break;
                }else if(inputFlagName === expectedFlagName || flagInfo.aliases?.some(alias=>inputFlagName === alias)){
                    valid = true;
                    if(flagInfo.boolFlag){
                        result[expectedFlagName] = {
                            value: true,
                        };
                        break;
                    }
                    const rawValue = args[++i] ?? "";
                    if(typeof flagInfo.parseValue === "function"){
                        result[expectedFlagName] = {
                            value: flagInfo.parseValue(rawValue, i, args),
                        };
                        break;
                    }
                    result[expectedFlagName] = {
                        value: rawValue,
                    };
                    break;
                }
            }
            if(!valid) throw new Error(`Unknown flag: \`${inputFlagName}\``);
        }else if(arg.startsWith("-")){
            const inputFlagName = arg.substring(1);
            for (const expectedFlagName of nonSubcommandFlagNames) {
                const flagInfo = config[expectedFlagName];
                if(flagInfo.shortAliases?.some(alias=>inputFlagName === alias)){
                    valid = true;
                    if(flagInfo.boolFlag){
                        result[expectedFlagName] = {
                            value: true,
                        };
                        break;
                    }
                    const rawValue = args[++i] ?? "";
                    if(typeof flagInfo.parseValue === "function"){
                        result[expectedFlagName] = {
                            value: flagInfo.parseValue(rawValue, i, args),
                        };
                        break;
                    }
                    result[expectedFlagName] = {
                        value: rawValue,
                    };
                    break;
                }
            }
            if(!valid) throw new Error(`Unknown flag: \`${inputFlagName}\``);
        }else{
            const inputSubcommandName = arg;
            for (const expectedSubcommandName of subcommandFlagNames) {
                const flagInfo = config[expectedSubcommandName];
                if(inputSubcommandName === expectedSubcommandName || flagInfo.aliases?.some(alias=>inputSubcommandName === alias) || flagInfo.shortAliases?.some(alias=>inputSubcommandName === alias)){
                    valid = true;
                    const ctx = upCtx ?? {shiftedArgs: 0};
                    if(flagInfo.flags){
                        ++i;
                        result[expectedSubcommandName] = {
                            flags: parseFlags(flagInfo.flags, args.slice(i), true, ctx),
                        };
                        i += ctx.shiftedArgs;
                    }
                    const rawValue = args[++i] ?? "";
                    if(flagInfo.parseValue){
                        if(rawValue){
                            const value = flagInfo.parseValue(rawValue, i, args);
                            if(result[expectedSubcommandName]){
                                result[expectedSubcommandName].value = value;
                            }else{
                                result[expectedSubcommandName] = {value: value};
                            }
                        }
                        break;
                    }
                    if(result[expectedSubcommandName]){
                        result[expectedSubcommandName].value = rawValue;
                    }else{
                        result[expectedSubcommandName] = {value: rawValue};
                    }
                    break;
                }
            }
            if(!valid && !fromSubcommand){
                throw new Error(`Unknown subcommand: \`${inputSubcommandName}\``);
            }
        }
        ++i;
    }
    for (const requiredFlagName of requiredFlagNames) {
        if(result[requiredFlagName]===undefined) throw new Error(`Flag \`--${requiredFlagName}\` is required`);
    }
    upCtx.shiftedArgs += i;
    return result;
}
