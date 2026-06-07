export interface IProduct {
    id: number,
    name: string,
    mainUnitName: string,
    subUnitName:string,
    subUnitNum:number,
    mainUnitNum:number,
    purchasePricePerMainUnit: number,
    wholesalePricePerMainUnit: number,
    halfWholesalePricePerMainUnit: number,
    retailPricePerSubUnit: number,
    allowRetailSale: boolean,
    isActive: boolean,
    createdAt: string,
    updatedAt: string,
    group?:string
}
