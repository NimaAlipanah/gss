
// Field condition for dependencies and conditional validation
export interface ConditionObject {
    field: string;
    operator: ComparisonOperator;
    value?: unknown;
}


// // Field condition for dependencies and conditional validation
// export interface FieldCondition {
//     field: string;
//     operator: ComparisonOperator;
//     value?: unknown;
// }




// Comparison operators for conditions
//   export type ComparisonOperator =
//     | 'eq'        // equals
//     | 'neq'       // not equals
//     | 'gt'        // greater than
//     | 'gte'       // greater than or equal
//     | 'lt'        // less than
//     | 'lte'       // less than or equal
//     | 'in'        // in array
//     | 'nin'       // not in array
//     | 'contains'      // string/array contains
//     | 'notContains'   // string/array doesn't contain
//     | 'startsWith'    // string starts with
//     | 'endsWith'      // string ends with
//     | 'matches'       // regex match
//     | 'notMatches'    // regex doesn't match
//     | 'empty'         // is empty/null/undefined
//     | 'notEmpty'      // is not empty
//     | 'between'       // number between [min, max]
//     | 'notBetween'    // number not between
//     | 'lengthEq'      // string/array length equals
//     | 'lengthGt'      // string/array length greater than
//     | 'lengthLt'      // string/array length less than
//     | 'hasKey'        // object has key
//     | 'isType';       // value is type (string, number, boolean, array, object)


// Comparison operators for conditions
export type ComparisonOperator =
    | 'eq'        // equals
    | 'neq'       // not equals
    | 'gt'        // greater than
    | 'gte'       // greater than or equal
    | 'lt'        // less than
    | 'lte'       // less than or equal
    | 'in'        // in array
    | 'nin'       // not in array
    | 'contains'      // string/array contains
    | 'notContains'   // string/array doesn't contain
    | 'startsWith'    // string starts with
    | 'endsWith'      // string ends with
    | 'matches'       // regex match
    | 'notMatches'    // regex doesn't match
    | 'empty'         // is empty/null/undefined
    | 'notEmpty'      // is not empty
    | 'between'       // number between [min, max]
    | 'notBetween'    // number not between
    | 'lengthEq'      // string/array length equals
    | 'lengthGt'      // string/array length greater than
    | 'lengthLt'      // string/array length less than
    | 'hasKey'        // object has key
    | 'isType';       // value is type (string, number, boolean, array, object)



// Group of conditions with logical operators
export interface ConditionGroup {
    operator: 'and' | 'or' | 'not';
    conditions: Array<ConditionObject | ConditionGroup>;
}

// // Group of conditions with logical operators
// export interface ConditionGroup {
//     operator: 'and' | 'or' | 'not';
//     conditions: Array<FieldCondition | ConditionGroup>;
// }

