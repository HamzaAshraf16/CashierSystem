export interface IRegister {
  name: string,
  username: string,
  password: string,
  confirmPassword: string,
  age: number,
  phoneNumber: string,
  address: string,
  role: string
}
export interface ILogin{
  username: string,
  password:string
}
export interface IupdateInfo{
  name: string,
  phoneNumber: string,
  address: string,
}
export interface AdminChange{
   userName: string,
  newPassword: string
}
// export interface LoginResponse {
//    token: string;
//    userId: number;
//    userName: string;
//    email: string;
//    expiresIn: number;
// }