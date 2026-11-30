// @ts-check

/**
 * @template {string} TName
 * @typedef {{name: TName, subcommand?: false, flags?: undefined|null, canBePositional?: boolean, boolFlag?: false, required?: boolean, parseValue?: (value: string, index: number, args: string[], ctx: {globalIndex: number})=>any, aliases?: string[], shortAliases?: string[]}} NormalFlag
 */

/**
 * @template {string} TName
 * @typedef {{name: TName, subcommand?: false, flags?: undefined|null, canBePositional?: boolean, boolFlag: true, required?: boolean, parseValue?: undefined|null, aliases?: string[], shortAliases?: string[]}} BoolFlag
 */

/**
 * @template {string} TName
 * @typedef {{name: TName, subcommand: true, flags: FlagConfig<TName>, canBePositional?: false, boolFlag?: false, required?: false, parseValue?: (value: string, index: number, args: string[], ctx: {globalIndex: number})=>any, aliases?: string[], shortAliases?: string[]}} SubcommandFlag
 */

/**
 * @template {string} TName
 * @typedef {(NormalFlag<TName> | BoolFlag<TName> | SubcommandFlag<TName>)[]} FlagConfig
 */

/**
 * @template {string} TName
 * @template {FlagConfig<TName>[number]} T
 * @template {T["name"]} K
 * @typedef {Extract<T, {name: K}>} FlagByName
 */

/**
 * @template {string} TName
 * @template {FlagConfig<TName>} TConfig
 * @typedef {{[K in TConfig[number]["name"]]?: {value?: FlagByName<TName, TConfig[number], K> extends BoolFlag<TName> ? boolean : (FlagByName<TName, TConfig[number], K>["parseValue"] extends (...args: any) => any ? ReturnType<FlagByName<TName, TConfig[number], K>["parseValue"]> : string), flags?: FlagByName<TName, TConfig[number], K> extends SubcommandFlag<TName> ? (FlagByName<TName, TConfig[number], K>["flags"] extends FlagConfig<TName> ? Flags<TName, FlagByName<TName, TConfig[number], K>["flags"]> : undefined) : undefined}}} Flags
 */

/**
 * @template {string} TName
 * @template {FlagConfig<TName>} TConfig
 * @param {TConfig} config
 * @param {string[]} args
 * @param {boolean} [fromSubcommand]
 * @param {{globalIndex: number}} [ctx]
 * @returns {Flags<TName, TConfig>}
 */
export function parseFlags(config, args, fromSubcommand = false, ctx = {globalIndex: 0}){
    const subcommandFlags = config.filter(flag=>flag.subcommand===true);
    const nonSubcommandFlags = config.filter(flag=>flag.subcommand!==true);
    const requiredFlags = config.filter(flag=>flag.required===true);
    const positionalFlags = config.filter(flag=>flag.canBePositional===true);

    let result = /** @type {Flags<TName, TConfig>} */(Object.fromEntries(
        config.map(flag=>[flag.name, undefined]),
    ));

    while(ctx.globalIndex < args.length){
        let valid = false;
        const arg = args[ctx.globalIndex];
        if(arg.startsWith("--")){
            const inputFlagName = arg.substring(2);
            for (const flagInfo of nonSubcommandFlags) {
                /** @type {TConfig[number]["name"]} */
                const expectedFlagName = flagInfo.name;
                if(inputFlagName.startsWith(`${String(expectedFlagName)}=`) || flagInfo.aliases?.some(alias=>inputFlagName.startsWith(`${alias}=`))){
                    valid = true;
                    if(flagInfo.boolFlag){
                        result[expectedFlagName] = /** @type {Flags<TName, TConfig>[TConfig[number]["name"]]} */({
                            value: true,
                        });
                        break;
                    }
                    const rawValue = inputFlagName.substring(String(expectedFlagName).length + 1);
                    if(typeof flagInfo.parseValue === "function"){
                        result[expectedFlagName] = {
                            value: flagInfo.parseValue(rawValue, ctx.globalIndex, args, ctx),
                        };
                        break;
                    }
                    result[expectedFlagName] = /** @type {Flags<TName, TConfig>[TConfig[number]["name"]]} */({
                        value: rawValue,
                    });
                    break;
                }else if(inputFlagName === expectedFlagName || flagInfo.aliases?.some(alias=>inputFlagName === alias)){
                    valid = true;
                    if(flagInfo.boolFlag){
                        result[expectedFlagName] = /** @type {Flags<TName, TConfig>[TConfig[number]["name"]]} */({
                            value: true,
                        });
                        break;
                    }
                    const rawValue = args[++ctx.globalIndex] ?? "";
                    if(typeof flagInfo.parseValue === "function"){
                        result[expectedFlagName] = {
                            value: flagInfo.parseValue(rawValue, ctx.globalIndex, args, ctx),
                        };
                        break;
                    }
                    result[expectedFlagName] = /** @type {Flags<TName, TConfig>[TConfig[number]["name"]]} */({
                        value: rawValue,
                    });
                    break;
                }
            }
            if(!valid) throw new Error(`Unknown flag: \`${inputFlagName}\``);
        }else if(arg.startsWith("-")){
            const inputFlagName = arg.substring(1);
            for (const flagInfo of nonSubcommandFlags) {
                /** @type {TConfig[number]["name"]} */
                const expectedFlagName = flagInfo.name;
                if(flagInfo.shortAliases?.some(alias=>inputFlagName === alias)){
                    valid = true;
                    if(flagInfo.boolFlag){
                        result[expectedFlagName] =  /** @type {Flags<TName, TConfig>[TConfig[number]["name"]]} */({
                            value: true,
                        });
                        break;
                    }
                    const rawValue = args[++ctx.globalIndex] ?? "";
                    if(typeof flagInfo.parseValue === "function"){
                        result[expectedFlagName] = {
                            value: flagInfo.parseValue(rawValue, ctx.globalIndex, args, ctx),
                        };
                        break;
                    }
                    result[expectedFlagName] = /** @type {Flags<TName, TConfig>[TConfig[number]["name"]]} */({
                        value: rawValue,
                    });
                    break;
                }
            }
            if(!valid) throw new Error(`Unknown flag: \`${inputFlagName}\``);
        }else{
            const inputSubcommandName = arg;
            for (const flagInfo of subcommandFlags) {
                /** @type {TConfig[number]["name"]} */
                const expectedSubcommandName = flagInfo.name;
                if(inputSubcommandName === expectedSubcommandName || flagInfo.aliases?.some(alias=>inputSubcommandName === alias) || flagInfo.shortAliases?.some(alias=>inputSubcommandName === alias)){
                    valid = true;
                    if(flagInfo.flags){
                        ++ctx.globalIndex;
                        result[expectedSubcommandName] = /** @type {Flags<TName, TConfig>[TConfig[number]["name"]]} */({
                            flags: parseFlags(flagInfo.flags, args, true, ctx),
                        });
                    }
                    const rawValue = args[++ctx.globalIndex] ?? "";
                    if(flagInfo.parseValue){
                        if(rawValue){
                            const value = flagInfo.parseValue(rawValue, ctx.globalIndex, args, ctx);
                            if(result[expectedSubcommandName]){
                                result[expectedSubcommandName].value = value;
                            }else{
                                result[expectedSubcommandName] = {value: value};
                            }
                        }
                        break;
                    }
                    if(result[expectedSubcommandName]){
                        result[expectedSubcommandName].value = /** @type {NonNullable<Flags<TName, TConfig>[TConfig[number]["name"]]>["value"]} */(rawValue);
                    }else{
                        result[expectedSubcommandName] = /** @type {Flags<TName, TConfig>[TConfig[number]["name"]]} */({value: rawValue});
                    }
                    break;
                }
            }
            if(!valid){
                let isPositional = false;
                if(positionalFlags.length > 0){
                    for (let j = 0; j < positionalFlags.length; ++j) {
                        const flagInfo = positionalFlags[j];
                        /** @type {TConfig[number]["name"]} */
                        const expectedFlagName = flagInfo.name;
                        if(result[expectedFlagName]){
                            continue;
                        }

                        isPositional = true;
                        
                        const rawValue = arg ?? "";
                        if(typeof flagInfo.parseValue === "function"){
                            result[expectedFlagName] = {
                                value: flagInfo.parseValue(rawValue, ctx.globalIndex, args, ctx),
                            };
                            break;
                        }

                        result[expectedFlagName] = /** @type {Flags<TName, TConfig>[TConfig[number]["name"]]} */({
                            value: rawValue,
                        });
                        break;
                    }
                }
                if(!isPositional){
                    if(!fromSubcommand){
                        throw new Error(`Unknown subcommand: \`${inputSubcommandName}\``);
                    }else{
                        --ctx.globalIndex;
                        break;
                    }
                }
            }
        }
        ++ctx.globalIndex;
    }
    for (const flagInfo of requiredFlags) {
        /** @type {TConfig[number]["name"]} */
        const requiredFlagName = flagInfo.name;
        if(result[requiredFlagName]===undefined) throw new Error(`Flag \`--${requiredFlagName}\` is required`);
    }
    return result;
}

// Example usage:
// const flags = parseFlags([
//     {
//         name: "hello", subcommand: true, flags: [
//             { name: "name", canBePositional: true, required: true, shortAliases: ["n"] },
//             { name: "age", parseValue: (value, index, args) => Number(value), shortAliases: ["a"] },
//         ]
//     },
// ], process.argv, false, {globalIndex: 2});
//
// if(flags.hello){
//     console.log(
//         `Hello, my name is ${flags.hello.flags?.name?.value}.${flags.hello.flags?.age ? ` I'm ${flags.hello.flags.age.value} years old` : ""}`
//     );
//     console.log(flags.hello.value);
// }
