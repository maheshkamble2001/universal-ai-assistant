import { DataTypes, Sequelize } from "sequelize";

// Definitions-only registration of the six identity/access tables from attendanceapi.zip.
export function registerIdentityModels(sequelize) {
  if (!(sequelize instanceof Sequelize)) throw new TypeError("A Sequelize connection is required.");
  const names = ["tbl_adminusers","tbl_usertypes","tbl_roleaccess","tbl_menuaccesscodes","tbl_menumodules","tbl_states"];
  if (sequelize.models.tbl_adminusers) {
    if (names.every((name) => sequelize.models[name])) return Object.freeze(Object.fromEntries(names.map((name) => [name,sequelize.models[name]])));
    throw new Error("Identity models are partially registered on this Sequelize connection.");
  }
  const define = (name, fields) => sequelize.define(name, fields, { tableName:name, timestamps:false, freezeTableName:true });
  const tbl_usertypes = define("tbl_usertypes", {
    UserTypeID:{type:DataTypes.INTEGER,primaryKey:true,autoIncrement:true,allowNull:false,unique:true},
    UserType:DataTypes.STRING, Status:{type:DataTypes.TINYINT,defaultValue:1,allowNull:false},
    IsDeleted:DataTypes.BOOLEAN, AddedOn:{type:DataTypes.DATE,defaultValue:DataTypes.NOW}
  });
  const tbl_states = define("tbl_states", {
    StateID:{type:DataTypes.INTEGER,primaryKey:true,autoIncrement:true,allowNull:false,unique:true},
    StateName:DataTypes.STRING(255), IsDeleted:{type:DataTypes.TINYINT,allowNull:false,defaultValue:0},
    AddedOn:{type:DataTypes.DATE,allowNull:false,defaultValue:DataTypes.NOW}
  });
  const tbl_adminusers = define("tbl_adminusers", {
    UserID:{type:DataTypes.INTEGER,primaryKey:true,allowNull:false,autoIncrement:true},
    UserTypeID:DataTypes.INTEGER,FirstName:DataTypes.STRING,LastName:DataTypes.STRING,EmailID:DataTypes.STRING,
    SocialID:DataTypes.STRING,UserName:DataTypes.STRING,Password:DataTypes.STRING,Mobile:DataTypes.STRING,
    Phone:DataTypes.STRING,Address:DataTypes.STRING,City:DataTypes.STRING,StateID:DataTypes.STRING,
    ZipCode:DataTypes.STRING,Status:DataTypes.BOOLEAN,IsDeleted:DataTypes.BOOLEAN,AddedOn:{type:DataTypes.DATE,defaultValue:DataTypes.NOW}
  });
  const tbl_menumodules = define("tbl_menumodules", {
    id:{type:DataTypes.INTEGER,primaryKey:true,autoIncrement:true,allowNull:false},
    modulename:DataTypes.STRING,moduledesc:DataTypes.STRING,addedon:{type:DataTypes.DATE,defaultValue:DataTypes.NOW}
  });
  const tbl_menuaccesscodes = define("tbl_menuaccesscodes", {
    id:{type:DataTypes.INTEGER,primaryKey:true,autoIncrement:true,allowNull:false},
    moduleid:DataTypes.INTEGER,access_code:DataTypes.INTEGER,access_name:DataTypes.STRING,
    status:DataTypes.TINYINT,isdeleted:DataTypes.TINYINT,addedon:{type:DataTypes.DATE,defaultValue:DataTypes.NOW}
  });
  const tbl_roleaccess = define("tbl_roleaccess", {
    id:{type:DataTypes.INTEGER,primaryKey:true,autoIncrement:true,allowNull:false},
    role_id:DataTypes.INTEGER,access_name:DataTypes.STRING,access_code:DataTypes.INTEGER,
    status:{type:DataTypes.BOOLEAN,allowNull:false,defaultValue:true},created_at:{type:DataTypes.DATE,defaultValue:DataTypes.NOW}
  });
  tbl_adminusers.belongsTo(tbl_usertypes,{foreignKey:"UserTypeID",as:"usersType"});
  tbl_adminusers.belongsTo(tbl_states,{foreignKey:"StateID",as:"State"});
  tbl_usertypes.hasMany(tbl_roleaccess,{foreignKey:"role_id",as:"RoleAccess"});
  tbl_usertypes.hasMany(tbl_adminusers,{foreignKey:"UserTypeID",as:"AdminUsers"});
  tbl_roleaccess.belongsTo(tbl_menuaccesscodes,{foreignKey:"access_code",targetKey:"access_code",as:"menuAccess"});
  tbl_menuaccesscodes.belongsTo(tbl_menumodules,{foreignKey:"moduleid",as:"module"});
  tbl_states.hasMany(tbl_adminusers,{foreignKey:"StateID",as:"AdminUsers"});
  return Object.freeze({tbl_adminusers,tbl_usertypes,tbl_roleaccess,tbl_menuaccesscodes,tbl_menumodules,tbl_states});
}
