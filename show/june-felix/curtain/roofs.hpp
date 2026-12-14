#pragma once
#include "waterfront.hpp"

namespace jf::curtain {
// Near rooftops, including the small glasshouse next to the quay.
// Leave paths between the stair door, the roof tank and each skylight.
struct Roof : Waterfront {
    using Waterfront::Waterfront;
    Paint brick{0x9e4d38,BLOCK},slate{0x515353,TILE},frame{0x35534b,STEEL},
        pane{0x447578,GLASS},vine{0x59632d,LEAF},clay{0xb76239,MATTE},
        canvas{0xceab72,CLOTH};

    void copes(float w,float d,Paint face,Dice& r,bool close){
        float rise=r.range(.34f,.68f);
        for(int i=0;i<4;i++){
            float width=i%2?d:w,depth=i%2?w:d;
            Scope turn(g,Frame{}.turn(Y,i*pi*.5f));
            box({0,rise*.5f,depth*.5f-.114f},{width,rise+.171f,.226f},0,face);
            box({0,rise+.077f,depth*.5f-.114f},{width+.076f,.115f,.322f},0,ivory);
            box({0,-.281f,depth*.5f+.284f},{width+.739f,.134f,.196f},0,basalt);
            if(!close)continue;
            int n=int(width/.49f);
            for(int j=0;j<n;j++)
                box({width*((j+.5f)/n-.5f),-.537f,depth*.5f+.169f},{.184f,.274f,.23f},0,face.tint(.712f));
            if(i%2==1)continue;
            for(int sign:{-1,1}){
                V a={sign*(width*.5f-.391f),-.23f,depth*.5f+.16f};
                g.rod(a,a-6.682f*Y,.058f,frame,7);
            }
            int bays=std::max(1,int(roundf(width/2.72f)));
            for(int j=0;j<bays;j++){
                float x=((j+.5f)/bays-.5f)*width;
                box({x,-.771f,depth*.5f+.039f},{width*.674f/bays,.128f,.158f},0,coping);
            }
        }
    }
    void vent(V p,float h,float radius){
        spin(p,{{radius*1.211f,0},{radius*1.211f,.28f*h},{radius,.297f*h},
                 {radius,h*.86f},{radius*.49f,h*.87f},{radius*.49f,h},
                 {radius*1.366f,h},{radius*1.366f,h+.063f},{0,h+.11f}},zinc,12);
        band(p+Y*h*.878f,radius,.037f,wire,12,4);
    }
    void skylight(float h,int n,Paint dye){
        float span=.613f*n,width=2.342f,angle=.519f;
        box({0,h*.5f,0},{span+.17f,h,width+.14f},0,patina);
        for(float t:{-1.f,1.f}){
            for(int i=0;i<=n;++i){
                float x=(i-n*.5f)*.613f;
                g.rod({x,h,t*width*.5f},{x,h+.669f,0},.041f,frame,6);
                if(i==n)continue;
                Scope glass(g,Frame{{x+.3065f,h+.322f,t*width*.25f}}.turn(X,t*angle));
                box({},{.607f,.04f,1.333f},0,dye);
            }
            box({0,h,t*width*.509f},{span+.021f,.102f,.079f},0,frame);
            if(t>0)for(float p:{-1.f,1.f}){
                Scope window(g,Frame{{p*span*.5f,h,0}}.turn(Y,p*pi*.5f));
                g.patch(1,1,[&](float u,float v){
                    return Vertex(V{(u-.5f)*(1-v)*width,v*.67f,0},dye,Q{u,v,0,0},Z);
                });
            }
        }
        box({0,h+.681f,0},{span+.23f,.106f,.163f},.026f,patina);
    }
    void glasshouse(V p,Dice& r){
        Scope at(g,Frame{p});
        Paint jadeGlass{0x52998b,GLASS};
        skylight(1.948f,10,jadeGlass);
        for(int i=0;i<4;++i){
            Scope side(g,Frame{}.turn(Y,i*pi*.5f));
            int n=i%2?4:10;
            float z=i%2?3.16f:1.249f;
            for(int k=0;k<=n;++k){
                float x=(k-n*.5f)*.613f;
                box({x,.959f,z},{.079f,1.942f,.081f},0,frame);
                if(k<n){
                    Paint window(r()<.154f?0xf79746:0x346865,GLASS);
                    box({x+.3065f,1.118f,z},{.582f,1.586f,.037f},0,window);
                }
            }
            for(float y:{.309f,1.269f,1.921f})
                box({0,y,z},{n*.613f,.073f,.106f},0,frame);
        }
        for(int i=0;i<7;++i)box({.61f*(i-3),.065f,1.792f},{.56f,.084f,.824f},0,walnut);
        for(int i=0;i<2;++i)planter({i?2.411f:-2.417f,0,1.873f},r,2.317f);
    }
    void planter(V p,Dice& r,float w){
        box(p+Y*.246f,{w,.504f,.67f},.039f,clay);
        box(p+Y*.478f,{w+.121f,.087f,.804f},.034f,ochre);
        box(p+Y*.536f,{w-.037f,.034f,.543f},0,walnut);
        for(int i=0;i<int(w*7);++i){
            V stem=p+V{r.sym()*(w*.5f-.176f),.533f,.16f*r.sym()};
            V tip=stem+V{.19f*r.sym(),r.range(.263f,1.056f),.235f*r.sym()};
            g.rod(stem,tip,.022f,wire,4);
            g.oval(tip,{.202f,.249f,.174f},vine.tint(r.range(.671f,1.438f)),7,5);
            for(int j=0;j<3;++j){
                V shoot=mix(stem,tip,(j+2)/5.f)+V{.206f*r.sym(),.071f,.11f*r.sym()};
                g.oval(shoot,{.142f,.212f,.141f},vine.tint(r.range(.71f,1.31f)),6,4);
            }
            if(r()>.61f)g.oval(tip+Y*.232f,vec(.076f),r()<.5f?ochre:coral,6,4);
        }
    }
    void stack(V p,Dice& r){
        float h=r.range(1.211f,2.372f);
        Scope at(g,Frame{p});
        box({0,h*.5f,0},{1.176f,h,.614f},0,brick);
        box({0,h-.079f,0},{1.286f,.211f,.746f},0,concrete);
        box({0,h+.078f,0},{1.414f,.116f,.824f},0,coping);
        for(int i=-1;i<=1;++i){
            V a={.381f*i,h+.123f,0};
            cylinder(a,.137f,.417f,crock,10,.019f);
            cylinder(a+Y*.38f,.16f,.116f,clay,10,.023f);
            cylinder(a+Y*.493f,.109f,.009f,dark,10,.003f);
        }
    }
    void tank(V pos,float k){
        Scope at(g,Frame{pos,X*k,Y*k,Z*k});
        for(int i=0;i<6;++i){
            Scope side(g,Frame{}.turn(Y,tau*i/6));
            box({0,.872f,1.386f},{.126f,1.764f,.132f},0,green);
            box({0,.144f,1.386f},{.332f,.343f,.358f},0,concrete);
            g.rod({0,.211f,1.38f},{1.195f,1.738f,.691f},.041f,wire,6);
            g.rod({0,1.746f,1.382f},{1.203f,.15f,.691f},.041f,wire,6);
        }
        cylinder(Y*1.734f,1.796f,.18f,zinc,32,.048f);
        cylinder(Y*1.853f,1.552f,3.032f,oak,36,.038f);
        for(int i=0;i<7;++i){
            float y=1.95f+2.79f*powf(float(i)/6,1.26f);
            band(Y*y,1.56f,.034f,wire,32,5);
        }
        spin({},{{1.739f,4.831f},{1.768f,4.932f},{.146f,5.719f},{0,5.722f}},patina,32);
        for(int i=0;i<14;++i){
            Scope rim(g,Frame{}.turn(Y,tau*i/14));
            g.rod({0,4.921f,1.769f},{0,5.744f,.146f},.019f,bronze,5);
        }
        cylinder(Y*5.716f,.139f,.15f,zinc,10,.036f);
        Scope ladder(g,Frame{}.turn(Y,.917f));
        for(float sign:{-1.f,1.f})
            g.rod({sign*.273f,0,1.856f},{sign*.273f,5.007f,1.856f},.033f,rail,6);
        for(int i=0;i<17;i++)
            g.rod({-.269f,.24f+.28f*i,1.854f},{.27f,.24f+.28f*i,1.854f},.024f,zinc,5);
        for(float h:{1.746f,4.381f})
            box({0,h,1.726f},{.548f,.074f,.367f},0,zinc);
    }
    void headhouse(V p,Dice& r,bool signal){
        Scope at(g,Frame{p});
        float h=r.range(2.54f,3.261f);
        box({0,h*.5f,0},{3.04f,h,2.894f},0,brick.tint(.783f));
        box({0,h-.117f,0},{3.179f,.177f,3.037f},0,ivory);
        box({0,h+.052f,0},{3.369f,.218f,3.236f},.04f,wire);
        box({-.146f,1.161f,1.459f},{1.31f,2.32f,.096f},0,concrete);
        box({-.146f,1.067f,1.524f},{1.152f,2.081f,.116f},0,frame);
        box({-.146f,1.49f,1.61f},{.877f,.73f,.076f},0,pane);
        for(int i=0;i<4;i++)box({-.146f,1.29f+.146f*i,1.671f},{.928f,.048f,.119f},0,patina);
        V base={.814f,h+.176f,-.671f};
        vent(base,.713f,.214f);
        if(signal){
            float phi=r.range(0,pi);
            Scope mast(g,Frame{{-.764f,h+.113f,.09f}}.turn(Y,phi));
            g.rod({},{0,3.811f,0},.032f,wire,6);
            for(float s:{3.01f,3.635f}){
                g.rod({-1.014f,s,0},{1.069f,s,0},.023f,wire,6);
                for(int i=-3;i<=3;i++){
                    float a=.527f+i*.057f;
                    g.rod({.297f*i,s,-a},{.297f*i,s,a},.016f,zinc,5);
                }
            }
        }
    }
    void compose(float x,float z,float y,float w,float d,Paint face){
        int i=int(floorf(x/16.86f));
        int row=z< -52?2:z<-26?1:z<0?0:-1;
        Dice r{uint32_t((31+i)*12637+1937*(row+6))};
        Scope roof(g,Frame{{0,y+.231f,0}});
        bool nearby=x> -119&&x<59;
        copes(w,d,face,r,nearby);
        float depth=d*.5f;
        stack({w*.369f,0,-depth+.976f},r);
        if(i%3)stack({-w*.339f,0,-depth+1.087f},r);
        bool busy=nearby&&(row==2||row==1);
        int type=(i*5+row*3+106)%7;
        if(i==-2&&row==2)type=2;
        if(i==-3&&row==1)type=1;
        if(type==1){
            tank({-.236f*w,0,.21f},r.range(.779f,.967f));
            headhouse({.19f*w,0,-depth*.349f},r,true);
        }else if(type==2&&busy){
            glasshouse({-.143f*w,0,1.7f},r);
            headhouse({w*.268f,0,-depth*.438f},r,false);
        }else if(type<4){
            headhouse({-.239f*w,0,-.367f*depth},r,type==0);
            for(int i=0;i<3;++i)vent({w*.24f+i*.631f,0,-.17f*depth},.96f+.07f*i,.218f);
        }else{
            Scope glass(g,Frame{{0,0,-1.119f}}.turn(Y,type==5?pi*.5f:0));
            skylight(r.range(.396f,.891f),type==5?6:11,pane);
        }
        if(!nearby)return;
        if(type!=2&&type!=1){
            for(int j=0;j<2;++j)planter({3.68f+j*1.89f,0,d*.36f},r,1.716f);
            vent({w*.388f,0,-1.67f},1.249f,.36f);
        }
        if(type==1||type==5||type==0){
            Scope lantern(g,Frame{{.37f,0,depth*.659f}});
            skylight(.472f,7,pane);
        }
    }
};
} // namespace jf::curtain
