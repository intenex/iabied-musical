// Print every performer's own rest skeleton as JSON for body.py: out/figure/rigs.json
#define JF_STAGE 1
#include "../june-felix/fitting.hpp"
using namespace jf;
int main(){
    const char* J[]={"HIPS","SPINE","CHEST","NECK","HEAD","CLAV_L","UPPER_L","ELBOW_L","WRIST_L","CLAV_R","UPPER_R","ELBOW_R","WRIST_R","THIGH_L","KNEE_L","FOOT_L","THIGH_R","KNEE_R","FOOT_R"};
    printf("{");
    for(int r=0;r<4;r++){
        Pose p=fitting(Role(r),true);
        printf("%s\"%s\":{\"bones\":{",r?",":"",castName[r]);
        for(int j=0;j<JOINTS;j++){auto&b=p.bone[j];printf("%s\"%s\":[[%.3f,%.3f,%.3f],[%.4f,%.4f,%.4f],[%.4f,%.4f,%.4f],[%.4f,%.4f,%.4f]]",j?",":"",J[j],b.o.x,b.o.y,b.o.z,b.x.x,b.x.y,b.x.z,b.y.x,b.y.y,b.y.z,b.z.x,b.z.y,b.z.z);}
        Frame s=p.skull(Role(r));
        printf("},\"skull\":[[%.3f,%.3f,%.3f],[%.4f,%.4f,%.4f],[%.4f,%.4f,%.4f],[%.4f,%.4f,%.4f]],\"finger\":[",s.o.x,s.o.y,s.o.z,s.x.x,s.x.y,s.x.z,s.y.x,s.y.y,s.y.z,s.z.x,s.z.y,s.z.z);
        for(int h=0;h<2;h++){printf("%s[",h?",":"");for(int d=0;d<5;d++){printf("%s[",d?",":"");for(int j=0;j<4;j++){auto q=p.finger[h][d][j];printf("%s[%.3f,%.3f,%.3f,%.3f]",j?",":"",q.x,q.y,q.z,q.w);}printf("]");}printf("]");}
        printf("]}");
    }
    printf("}\n");
}
